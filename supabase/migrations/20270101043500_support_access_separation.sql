-- Forward hardening: platform support users must never also have standing
-- membership in the school whose records they access, and cannot approve
-- their own support requests.

CREATE OR REPLACE FUNCTION app_private.request_support_access(
  p_school_id uuid,
  p_reason text,
  p_scope text[],
  p_duration_minutes smallint DEFAULT 60
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_request_id uuid;
BEGIN
  IF NOT app_private.is_platform_support() OR NOT app_private.requires_aal2() THEN
    RAISE EXCEPTION 'platform support AAL2 session required' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (
    SELECT 1
    FROM public.user_mfa_security_state AS mfa
    WHERE mfa.user_id = app_private.current_rendo_user_id()
      AND mfa.verified_totp_factor_count >= 2
      AND mfa.verified_at >= now() - interval '24 hours'
      AND mfa.verified_at <= now()
  ) THEN
    RAISE EXCEPTION 'two verified TOTP factors must be attested by the server' USING ERRCODE = '42501';
  END IF;
  IF p_reason IS NULL OR length(btrim(p_reason)) NOT BETWEEN 10 AND 1000
     OR p_duration_minutes NOT BETWEEN 15 AND 240
     OR p_scope IS NULL OR cardinality(p_scope) < 1 OR cardinality(p_scope) > 10
     OR NOT (p_scope <@ ARRAY['school.read', 'students.read']::text[]) THEN
    RAISE EXCEPTION 'invalid support access request';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.schools WHERE id = p_school_id AND status = 'active') THEN
    RAISE EXCEPTION 'school not found';
  END IF;
  IF EXISTS (
    SELECT 1
    FROM public.school_memberships AS m
    JOIN public.users AS u ON u.id = m.user_id
    WHERE m.school_id = p_school_id
      AND m.status = 'active'
      AND u.auth_user_id = app_private.current_auth_uid()
  ) THEN
    RAISE EXCEPTION 'platform support requestor must not have standing school membership'
      USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.support_access_requests (
    school_id, requested_by_auth_user_id, reason, scope, requested_duration_minutes
  ) VALUES (
    p_school_id, app_private.current_auth_uid(), btrim(p_reason), p_scope, p_duration_minutes
  ) RETURNING id INTO v_request_id;

  INSERT INTO public.support_access_events (
    school_id, request_id, actor_auth_user_id, event_key, metadata
  ) VALUES (
    p_school_id, v_request_id, app_private.current_auth_uid(), 'support_access.requested',
    jsonb_build_object('scope', p_scope, 'duration_minutes', p_duration_minutes)
  );

  INSERT INTO public.platform_audit_events (
    actor_auth_user_id, action, resource_type, resource_id, outcome, metadata
  ) VALUES (
    app_private.current_auth_uid(), 'support_access.requested', 'support_access_request',
    v_request_id::text, 'success', jsonb_build_object('school_id', p_school_id)
  );

  RETURN v_request_id;
END
$function$;
ALTER FUNCTION app_private.request_support_access(uuid, text, text[], smallint)
  OWNER TO rendo_function_owner;

CREATE OR REPLACE FUNCTION app_private.approve_support_access(p_request_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_request public.support_access_requests%ROWTYPE;
  v_user_id uuid;
  v_grant_id uuid;
BEGIN
  SELECT * INTO v_request
  FROM public.support_access_requests
  WHERE id = p_request_id AND status = 'pending'
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'support access request unavailable'; END IF;

  v_user_id := app_private.assert_actor_permission_and_mfa(
    v_request.school_id, 'support.access.approve', true
  );
  IF NOT EXISTS (
    SELECT 1
    FROM public.school_memberships AS m
    JOIN public.membership_roles AS mr ON mr.membership_id = m.id AND mr.school_id = m.school_id
    JOIN public.roles AS r ON r.id = mr.role_id AND r.school_id = mr.school_id
    WHERE m.school_id = v_request.school_id
      AND m.user_id = v_user_id AND m.status = 'active' AND r.role_key = 'owner'
  ) THEN
    RAISE EXCEPTION 'school owner approval required' USING ERRCODE = '42501';
  END IF;
  IF v_request.requested_by_auth_user_id = app_private.current_auth_uid() THEN
    RAISE EXCEPTION 'support requester cannot approve their own access grant'
      USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.support_access_grants (
    request_id, school_id, support_auth_user_id, approved_by_user_id,
    scope, starts_at, expires_at, read_only
  ) VALUES (
    p_request_id, v_request.school_id, v_request.requested_by_auth_user_id, v_user_id,
    v_request.scope, now(), now() + make_interval(mins => v_request.requested_duration_minutes), true
  ) RETURNING id INTO v_grant_id;

  UPDATE public.support_access_requests
  SET status = 'approved', decided_by_user_id = v_user_id, decided_at = now(), updated_at = now()
  WHERE id = p_request_id;

  INSERT INTO public.support_access_events (
    school_id, request_id, grant_id, actor_auth_user_id, event_key, metadata
  ) VALUES (
    v_request.school_id, p_request_id, v_grant_id, app_private.current_auth_uid(),
    'support_access.approved',
    jsonb_build_object('scope', v_request.scope, 'expires_at', now() + make_interval(mins => v_request.requested_duration_minutes))
  );

  INSERT INTO public.audit_events (
    school_id, actor_user_id, actor_kind, action, resource_type, resource_id, outcome
  ) VALUES (
    v_request.school_id, v_user_id, 'user', 'support_access.approved',
    'support_access_grant', v_grant_id::text, 'success'
  );

  RETURN v_grant_id;
END
$function$;
ALTER FUNCTION app_private.approve_support_access(uuid) OWNER TO rendo_function_owner;

CREATE OR REPLACE FUNCTION app_private.is_active_support_access(
  p_school_id uuid,
  p_permission_key text
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT app_private.is_platform_support()
    AND NOT EXISTS (
      SELECT 1
      FROM public.school_memberships AS m
      JOIN public.users AS u ON u.id = m.user_id
      WHERE m.school_id = p_school_id
        AND m.status = 'active'
        AND u.auth_user_id = app_private.current_auth_uid()
    )
    AND EXISTS (
      SELECT 1
      FROM public.support_access_grants AS g
      WHERE g.school_id = p_school_id
        AND g.support_auth_user_id = app_private.current_auth_uid()
        AND g.revoked_at IS NULL
        AND g.read_only = true
        AND now() >= g.starts_at
        AND now() < g.expires_at
        AND p_permission_key = ANY(g.scope)
    )
$function$;
ALTER FUNCTION app_private.is_active_support_access(uuid, text) OWNER TO rendo_function_owner;
