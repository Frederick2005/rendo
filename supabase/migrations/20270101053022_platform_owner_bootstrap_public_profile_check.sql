-- Keep the restricted function owner out of the auth schema. The minimal
-- public.users profile is the authoritative Rendo-side mapping for Auth IDs.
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
     OR NOT EXISTS (
       SELECT 1 FROM public.users
       WHERE auth_user_id = p_target_auth_user_id
     )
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

ALTER FUNCTION app_private.request_platform_owner_bootstrap(uuid, text)
  OWNER TO rendo_function_owner;

REVOKE ALL ON FUNCTION app_private.request_platform_owner_bootstrap(uuid, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION app_private.request_platform_owner_bootstrap(uuid, text)
  TO rendo_runtime;
