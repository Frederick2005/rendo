-- Narrow the non-login SECURITY DEFINER owner to the tables and verbs
-- required by Phase 1a commands. Student-domain writes are intentionally not
-- granted until their later server command functions are implemented.
BEGIN;

CREATE OR REPLACE FUNCTION app_private.change_member_role(
  p_school_id uuid,
  p_membership_id uuid,
  p_role_key text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_actor uuid;
  v_target_user_id uuid;
  v_target_role_id uuid;
  v_actor_membership_id uuid;
BEGIN
  v_actor := app_private.assert_actor_permission_and_mfa(p_school_id, 'roles.manage', false);
  IF p_role_key = 'owner' THEN RAISE EXCEPTION 'owner transfer requires the controlled transfer process'; END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_school_id::text || ':' || p_membership_id::text, 0)
  );

  SELECT user_id INTO v_target_user_id
  FROM public.school_memberships
  WHERE id = p_membership_id AND school_id = p_school_id AND status = 'active';
  IF v_target_user_id IS NULL OR v_target_user_id = v_actor THEN
    RAISE EXCEPTION 'target membership unavailable';
  END IF;

  SELECT id INTO v_target_role_id FROM public.roles
  WHERE school_id = p_school_id AND role_key = p_role_key;
  IF v_target_role_id IS NULL THEN RAISE EXCEPTION 'role unavailable'; END IF;

  SELECT id INTO v_actor_membership_id FROM public.school_memberships
  WHERE school_id = p_school_id AND user_id = v_actor AND status = 'active';

  IF EXISTS (
    SELECT rp.permission_key FROM public.role_permissions rp
    WHERE rp.school_id = p_school_id AND rp.role_id = v_target_role_id
    EXCEPT
    SELECT rp.permission_key FROM public.role_permissions rp
    JOIN public.membership_roles mr ON mr.role_id = rp.role_id AND mr.school_id = rp.school_id
    WHERE rp.school_id = p_school_id AND mr.membership_id = v_actor_membership_id
  ) THEN
    RAISE EXCEPTION 'cannot delegate permissions not held by the actor' USING ERRCODE = '42501';
  END IF;

  IF p_role_key = 'bursar' AND NOT EXISTS (
    SELECT 1 FROM public.user_mfa_security_state ms
    WHERE ms.user_id = v_target_user_id
      AND ms.verified_totp_factor_count >= 2
      AND ms.verified_at > now() - interval '24 hours'
  ) THEN
    RAISE EXCEPTION 'target must have two server-attested TOTP factors before bursar assignment' USING ERRCODE = '42501';
  END IF;

  DELETE FROM public.membership_roles
  WHERE school_id = p_school_id AND membership_id = p_membership_id;
  INSERT INTO public.membership_roles (school_id, membership_id, role_id)
  VALUES (p_school_id, p_membership_id, v_target_role_id);

  INSERT INTO public.audit_events (school_id, actor_user_id, actor_kind, action, resource_type, resource_id, outcome, metadata)
  VALUES (p_school_id, v_actor, 'user', 'membership.role_changed', 'school_membership', p_membership_id::text, 'success',
          jsonb_build_object('role_key', p_role_key));
END;
$fn$;
ALTER FUNCTION app_private.change_member_role(uuid, uuid, text) OWNER TO rendo_function_owner;

REVOKE ALL ON ALL TABLES IN SCHEMA public FROM rendo_function_owner;
REVOKE SELECT ON public.permission_catalog, public.module_catalog FROM PUBLIC, anon, authenticated;

GRANT SELECT ON
  public.users,
  public.platform_admins,
  public.school_creation_requests,
  public.school_invitations,
  public.user_mfa_security_state,
  public.schools,
  public.school_memberships,
  public.roles,
  public.role_permissions,
  public.membership_roles,
  public.permission_catalog,
  public.module_catalog,
  public.school_modules,
  public.student_id_settings
TO rendo_function_owner;

GRANT INSERT ON
  public.school_creation_requests,
  public.school_invitations,
  public.schools,
  public.school_settings,
  public.roles,
  public.role_permissions,
  public.school_modules,
  public.school_memberships,
  public.membership_roles,
  public.audit_events,
  public.platform_audit_events,
  public.outbox_events,
  public.student_id_settings
TO rendo_function_owner;

GRANT UPDATE ON
  public.school_creation_requests,
  public.school_invitations,
  public.user_mfa_security_state
TO rendo_function_owner;

GRANT INSERT, UPDATE ON public.user_mfa_security_state TO rendo_function_owner;
GRANT DELETE ON public.membership_roles TO rendo_function_owner;

-- The runtime login inherits no table rights; only SECURITY DEFINER commands
-- can perform the narrow writes above.
COMMIT;
