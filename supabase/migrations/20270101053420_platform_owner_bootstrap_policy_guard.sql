-- Allow platform_admins writes only while the two-person bootstrap command
-- is performing its already-validated insert. The function owner is NOLOGIN.
DROP POLICY IF EXISTS platform_admins_function_owner_insert ON public.platform_admins;
CREATE POLICY platform_admins_function_owner_insert
  ON public.platform_admins
  FOR INSERT
  TO rendo_function_owner
  WITH CHECK (
    current_setting('app.platform_owner_bootstrap', true) = 'true'
  );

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

  PERFORM set_config('app.platform_owner_bootstrap', 'true', true);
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
  PERFORM set_config('app.platform_owner_bootstrap', 'false', true);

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
