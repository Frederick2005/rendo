-- Two-person, AAL2 + two-authenticator platform-owner bootstrap.
CREATE TABLE IF NOT EXISTS public.platform_owner_bootstrap_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  target_auth_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  requested_by_auth_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  approved_by_auth_user_id uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  reason text NOT NULL CHECK (length(btrim(reason)) BETWEEN 10 AND 1000),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'denied', 'expired', 'cancelled')),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '24 hours'),
  created_at timestamptz NOT NULL DEFAULT now(),
  approved_at timestamptz,
  CHECK (target_auth_user_id <> requested_by_auth_user_id),
  CHECK (approved_by_auth_user_id IS NULL OR (
    approved_by_auth_user_id <> requested_by_auth_user_id
    AND approved_by_auth_user_id <> target_auth_user_id
  ))
);

CREATE INDEX IF NOT EXISTS platform_owner_bootstrap_pending_idx
  ON public.platform_owner_bootstrap_requests (status, expires_at);

ALTER TABLE public.platform_owner_bootstrap_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.platform_owner_bootstrap_requests FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.platform_owner_bootstrap_requests TO rendo_function_owner;
GRANT INSERT, UPDATE ON public.platform_admins TO rendo_function_owner;

CREATE POLICY platform_owner_bootstrap_function_owner_scope
  ON public.platform_owner_bootstrap_requests FOR ALL TO rendo_function_owner
  USING (app_private.is_platform_admin())
  WITH CHECK (app_private.is_platform_admin());

CREATE POLICY platform_admins_function_owner_insert
  ON public.platform_admins FOR INSERT TO rendo_function_owner
  WITH CHECK (app_private.is_platform_admin());

CREATE POLICY platform_admins_function_owner_update
  ON public.platform_admins FOR UPDATE TO rendo_function_owner
  USING (app_private.is_platform_admin())
  WITH CHECK (app_private.is_platform_admin());

GRANT CREATE ON SCHEMA app_private TO rendo_function_owner;

CREATE OR REPLACE FUNCTION app_private.assert_platform_admin_bootstrap_mfa()
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_auth_user_id uuid := app_private.current_auth_uid();
  v_user_id uuid;
  v_factor_count smallint;
  v_verified_at timestamptz;
BEGIN
  v_user_id := app_private.current_rendo_user_id();
  IF v_auth_user_id IS NULL OR v_user_id IS NULL
     OR NOT app_private.requires_aal2()
     OR NOT EXISTS (
       SELECT 1 FROM public.platform_admins AS pa
       WHERE pa.auth_user_id = v_auth_user_id
         AND pa.status = 'active'
         AND pa.admin_role IN ('platform_admin', 'platform_owner')
     ) THEN
    RAISE EXCEPTION 'active platform administrator AAL2 session required' USING ERRCODE = '42501';
  END IF;

  SELECT mfa.verified_totp_factor_count, mfa.verified_at
    INTO v_factor_count, v_verified_at
  FROM public.user_mfa_security_state AS mfa
  WHERE mfa.user_id = v_user_id;

  IF COALESCE(v_factor_count, 0) < 2
     OR v_verified_at IS NULL
     OR v_verified_at < now() - interval '24 hours'
     OR v_verified_at > now() THEN
    RAISE EXCEPTION 'two verified TOTP factors must be attested by the server' USING ERRCODE = '42501';
  END IF;

  RETURN v_auth_user_id;
END
$function$;
ALTER FUNCTION app_private.assert_platform_admin_bootstrap_mfa() OWNER TO rendo_function_owner;

CREATE OR REPLACE FUNCTION app_private.request_platform_owner_bootstrap(
  p_target_auth_user_id uuid,
  p_reason text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_request_id uuid;
  v_actor_auth_user_id uuid;
BEGIN
  v_actor_auth_user_id := app_private.assert_platform_admin_bootstrap_mfa();
  IF p_target_auth_user_id IS NULL
     OR p_target_auth_user_id = v_actor_auth_user_id
     OR NOT EXISTS (SELECT 1 FROM auth.users WHERE id = p_target_auth_user_id)
     OR p_reason IS NULL
     OR length(btrim(p_reason)) NOT BETWEEN 10 AND 1000 THEN
    RAISE EXCEPTION 'invalid platform-owner bootstrap request';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.platform_admins
    WHERE status = 'active' AND admin_role = 'platform_owner'
  ) THEN
    RAISE EXCEPTION 'an active platform owner already exists' USING ERRCODE = '23505';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.platform_owner_bootstrap_requests
    WHERE target_auth_user_id = p_target_auth_user_id
      AND status = 'pending' AND expires_at > now()
  ) THEN
    RAISE EXCEPTION 'a pending owner bootstrap request already exists' USING ERRCODE = '23505';
  END IF;

  INSERT INTO public.platform_owner_bootstrap_requests (
    target_auth_user_id, requested_by_auth_user_id, reason
  ) VALUES (
    p_target_auth_user_id, v_actor_auth_user_id, btrim(p_reason)
  ) RETURNING id INTO v_request_id;

  INSERT INTO public.platform_audit_events (
    actor_auth_user_id, action, resource_type, resource_id, outcome, metadata
  ) VALUES (
    v_actor_auth_user_id, 'platform_owner.bootstrap_requested',
    'platform_owner_bootstrap_request', v_request_id::text, 'success',
    jsonb_build_object('target_auth_user_id', p_target_auth_user_id)
  );

  RETURN v_request_id;
END
$function$;
ALTER FUNCTION app_private.request_platform_owner_bootstrap(uuid, text) OWNER TO rendo_function_owner;

CREATE OR REPLACE FUNCTION app_private.approve_platform_owner_bootstrap(p_request_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_request public.platform_owner_bootstrap_requests%ROWTYPE;
  v_approver_auth_user_id uuid;
BEGIN
  v_approver_auth_user_id := app_private.assert_platform_admin_bootstrap_mfa();

  SELECT * INTO v_request
  FROM public.platform_owner_bootstrap_requests
  WHERE id = p_request_id AND status = 'pending' AND expires_at > now()
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'pending, unexpired platform-owner request unavailable';
  END IF;

  IF v_approver_auth_user_id = v_request.requested_by_auth_user_id
     OR v_approver_auth_user_id = v_request.target_auth_user_id THEN
    RAISE EXCEPTION 'requester, target and approver must be three distinct identities'
      USING ERRCODE = '42501';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.platform_admins
    WHERE status = 'active' AND admin_role = 'platform_owner'
  ) THEN
    RAISE EXCEPTION 'an active platform owner already exists' USING ERRCODE = '23505';
  END IF;

  INSERT INTO public.platform_admins (
    auth_user_id, created_by_auth_user_id, approved_by_auth_user_id, admin_role, status
  ) VALUES (
    v_request.target_auth_user_id, v_request.requested_by_auth_user_id,
    v_approver_auth_user_id, 'platform_owner', 'active'
  )
  ON CONFLICT (auth_user_id) DO UPDATE
  SET created_by_auth_user_id = EXCLUDED.created_by_auth_user_id,
      approved_by_auth_user_id = EXCLUDED.approved_by_auth_user_id,
      admin_role = 'platform_owner',
      status = 'active';

  UPDATE public.platform_owner_bootstrap_requests
  SET status = 'approved',
      approved_by_auth_user_id = v_approver_auth_user_id,
      approved_at = now()
  WHERE id = p_request_id;

  INSERT INTO public.platform_audit_events (
    actor_auth_user_id, action, resource_type, resource_id, outcome, metadata
  ) VALUES (
    v_approver_auth_user_id, 'platform_owner.bootstrap_approved',
    'platform_owner_bootstrap_request', p_request_id::text, 'success',
    jsonb_build_object('target_auth_user_id', v_request.target_auth_user_id,
                       'requested_by_auth_user_id', v_request.requested_by_auth_user_id)
  );

  RETURN v_request.target_auth_user_id;
END
$function$;
ALTER FUNCTION app_private.approve_platform_owner_bootstrap(uuid) OWNER TO rendo_function_owner;

REVOKE CREATE ON SCHEMA app_private FROM rendo_function_owner;
REVOKE ALL ON FUNCTION app_private.assert_platform_admin_bootstrap_mfa() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION app_private.request_platform_owner_bootstrap(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION app_private.approve_platform_owner_bootstrap(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION app_private.request_platform_owner_bootstrap(uuid, text) TO rendo_runtime;
GRANT EXECUTE ON FUNCTION app_private.approve_platform_owner_bootstrap(uuid) TO rendo_runtime;
