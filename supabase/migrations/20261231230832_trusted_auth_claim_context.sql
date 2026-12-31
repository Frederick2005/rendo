-- Remove private-function dependence on the protected auth schema.
-- The trusted server verifies the Supabase user first, then sets transaction-local
-- verified contact claims; browser requests cannot set these GUCs through PostgREST.
BEGIN;

CREATE OR REPLACE FUNCTION app_private.current_auth_uid()
RETURNS uuid
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_sub text;
  v_claims jsonb;
BEGIN
  v_sub := NULLIF(current_setting('request.jwt.claim.sub', true), '');
  IF v_sub IS NULL THEN
    v_claims := NULLIF(current_setting('request.jwt.claims', true), '')::jsonb;
    v_sub := v_claims ->> 'sub';
  END IF;
  IF v_sub IS NULL THEN RETURN NULL; END IF;
  RETURN v_sub::uuid;
EXCEPTION
  WHEN OTHERS THEN RETURN NULL;
END;
$fn$;
ALTER FUNCTION app_private.current_auth_uid() OWNER TO rendo_function_owner;
REVOKE ALL ON FUNCTION app_private.current_auth_uid() FROM PUBLIC, anon, authenticated, rendo_runtime;
GRANT EXECUTE ON FUNCTION app_private.current_auth_uid() TO rendo_function_owner;

CREATE OR REPLACE FUNCTION app_private.current_rendo_user_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT u.id
  FROM public.users AS u
  WHERE u.auth_user_id = app_private.current_auth_uid()
    AND u.status = 'active'
  LIMIT 1
$fn$;

CREATE OR REPLACE FUNCTION app_private.is_platform_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT EXISTS (
    SELECT 1 FROM public.platform_admins AS pa
    WHERE pa.auth_user_id = app_private.current_auth_uid() AND pa.status = 'active'
  )
$fn$;

CREATE OR REPLACE FUNCTION app_private.is_active_member(p_school_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT p_school_id IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.school_memberships AS m
    JOIN public.users AS u ON u.id = m.user_id
    WHERE m.school_id = p_school_id
      AND m.status = 'active'
      AND u.auth_user_id = app_private.current_auth_uid()
      AND u.status = 'active'
  )
$fn$;

CREATE OR REPLACE FUNCTION app_private.requires_aal2()
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $fn$
  SELECT COALESCE(
    NULLIF(current_setting('request.jwt.claim.aal', true), ''),
    NULLIF((NULLIF(current_setting('request.jwt.claims', true), '')::jsonb) ->> 'aal', ''),
    'aal1'
  ) = 'aal2'
$fn$;

CREATE OR REPLACE FUNCTION app_private.request_school_creation(
  p_slug text,
  p_name text,
  p_district text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_user_id uuid;
  v_verified boolean;
  v_request_id uuid;
BEGIN
  v_user_id := app_private.current_rendo_user_id();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'authentication required' USING ERRCODE = '42501';
  END IF;
  v_verified := current_setting('app.auth_email_verified', true) = 'true'
             OR current_setting('app.auth_phone_verified', true) = 'true';
  IF NOT COALESCE(v_verified, false) THEN
    RAISE EXCEPTION 'verified email or phone is required' USING ERRCODE = '42501';
  END IF;
  IF p_slug IS NULL OR p_slug !~ '^[a-z0-9][a-z0-9-]{1,58}[a-z0-9]$'
     OR p_name IS NULL OR length(trim(p_name)) NOT BETWEEN 2 AND 180 THEN
    RAISE EXCEPTION 'invalid school details';
  END IF;
  INSERT INTO public.school_creation_requests (requester_user_id, proposed_slug, proposed_name, district)
  VALUES (v_user_id, p_slug, trim(p_name), NULLIF(trim(p_district), ''))
  RETURNING id INTO v_request_id;
  INSERT INTO public.platform_audit_events (actor_auth_user_id, action, resource_type, resource_id, outcome)
  VALUES (app_private.current_auth_uid(), 'school_creation.requested', 'school_creation_request', v_request_id::text, 'success');
  RETURN v_request_id;
END;
$fn$;

CREATE OR REPLACE FUNCTION app_private.approve_school_creation(p_request_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_request public.school_creation_requests%ROWTYPE;
  v_school_id uuid;
  v_owner_role_id uuid;
  v_role_id uuid;
  v_role_key text;
  v_factor_count smallint;
  v_verified_at timestamptz;
BEGIN
  IF NOT app_private.is_platform_admin() OR NOT app_private.requires_aal2() THEN
    RAISE EXCEPTION 'platform administrator AAL2 session required' USING ERRCODE = '42501';
  END IF;
  SELECT verified_totp_factor_count, verified_at INTO v_factor_count, v_verified_at
  FROM public.user_mfa_security_state WHERE user_id = app_private.current_rendo_user_id();
  IF COALESCE(v_factor_count, 0) < 2 OR v_verified_at IS NULL OR v_verified_at < now() - interval '24 hours' THEN
    RAISE EXCEPTION 'two verified TOTP factors must be attested by the server' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_request
  FROM public.school_creation_requests
  WHERE id = p_request_id AND status = 'pending'
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'request unavailable'; END IF;

  INSERT INTO public.schools (slug, name, country_code, status)
  VALUES (v_request.proposed_slug, v_request.proposed_name, v_request.country_code, 'active')
  RETURNING id INTO v_school_id;

  INSERT INTO public.school_settings (school_id, settings)
  VALUES (v_school_id, jsonb_build_object('district', v_request.district, 'locale', 'en-UG'));

  FOR v_role_key IN SELECT unnest(ARRAY['owner','headteacher','registrar','teacher','bursar'])
  LOOP
    INSERT INTO public.roles (school_id, role_key, name, is_system_role)
    VALUES (v_school_id, v_role_key, initcap(replace(v_role_key, '_', ' ')), true)
    RETURNING id INTO v_role_id;

    IF v_role_key = 'owner' THEN
      INSERT INTO public.role_permissions (school_id, role_id, permission_key)
      SELECT v_school_id, v_role_id, pc.permission_key FROM public.permission_catalog AS pc;
    ELSIF v_role_key = 'headteacher' THEN
      INSERT INTO public.role_permissions (school_id, role_id, permission_key)
      SELECT v_school_id, v_role_id, pc.permission_key
      FROM public.permission_catalog AS pc
      WHERE pc.permission_key IN (
        'school.read','school.manage','memberships.read','memberships.manage','roles.manage',
        'audit.read','students.read','students.create','students.update','students.archive',
        'students.guardians.read','students.enrolments.read','students.enrolments.manage',
        'academics.read','academics.years.manage','academics.terms.manage','academics.classes.manage',
        'academics.subjects.manage','attendance.read','attendance.record','attendance.correct',
        'marks.read','marks.enter','marks.approve','marks.publish','reports.read','reports.export'
      );
    ELSIF v_role_key = 'registrar' THEN
      INSERT INTO public.role_permissions (school_id, role_id, permission_key)
      SELECT v_school_id, v_role_id, pc.permission_key FROM public.permission_catalog AS pc
      WHERE pc.permission_key IN (
        'school.read','students.read','students.create','students.update','students.archive',
        'students.guardians.read','students.status.transition','students.enrolments.read',
        'students.enrolments.manage','students.id_settings.manage','students.cards.read',
        'students.cards.design','students.cards.issue','students.cards.reprint','students.cards.revoke',
        'students.cards.export','academics.read','academics.years.manage','academics.terms.manage',
        'academics.classes.manage','academics.subjects.manage','memberships.read','reports.read'
      );
    ELSIF v_role_key = 'teacher' THEN
      INSERT INTO public.role_permissions (school_id, role_id, permission_key)
      SELECT v_school_id, v_role_id, pc.permission_key FROM public.permission_catalog AS pc
      WHERE pc.permission_key IN ('school.read','students.read','academics.read','students.enrolments.read','attendance.read','attendance.record','marks.read','marks.enter','reports.read');
    ELSE
      INSERT INTO public.role_permissions (school_id, role_id, permission_key)
      SELECT v_school_id, v_role_id, pc.permission_key FROM public.permission_catalog AS pc
      WHERE pc.permission_key IN ('school.read','students.read','finance.read','finance.manage','finance.receipts.issue','finance.reverse','reports.read','reports.export','students.guardians.read');
    END IF;
    IF v_role_key = 'owner' THEN v_owner_role_id := v_role_id; END IF;
  END LOOP;

  INSERT INTO public.school_modules (school_id, module_key, enabled)
  SELECT v_school_id, mc.module_key, mc.is_core FROM public.module_catalog AS mc;

  INSERT INTO public.school_memberships (school_id, user_id, status, joined_at)
  VALUES (v_school_id, v_request.requester_user_id, 'active', now())
  RETURNING id INTO v_role_id;

  INSERT INTO public.membership_roles (school_id, membership_id, role_id)
  VALUES (v_school_id, v_role_id, v_owner_role_id);

  UPDATE public.school_creation_requests
  SET status = 'approved',
      decided_by_auth_user_id = app_private.current_auth_uid(),
      decided_at = now(),
      created_school_id = v_school_id
  WHERE id = v_request.id;

  INSERT INTO public.audit_events (school_id, actor_user_id, actor_kind, action, resource_type, resource_id, outcome)
  VALUES (v_school_id, app_private.current_rendo_user_id(), 'user', 'school.created', 'school', v_school_id::text, 'success');

  INSERT INTO public.platform_audit_events (actor_auth_user_id, action, resource_type, resource_id, outcome, metadata)
  VALUES (app_private.current_auth_uid(), 'school_creation.approved', 'school_creation_request', v_request.id::text, 'success',
          jsonb_build_object('school_id', v_school_id));

  INSERT INTO public.outbox_events (school_id, event_key, event_version, aggregate_type, aggregate_id, payload)
  VALUES (v_school_id, 'school.created', 1, 'school', v_school_id::text,
          jsonb_build_object('school_id', v_school_id, 'created_by', v_request.requester_user_id));

  RETURN v_school_id;
END;
$fn$;

CREATE OR REPLACE FUNCTION app_private.accept_school_invitation(p_invitation_id uuid, p_token text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_invitation public.school_invitations%ROWTYPE;
  v_user_id uuid;
  v_auth_email text;
  v_email_confirmed timestamptz;
  v_auth_phone text;
  v_phone_confirmed timestamptz;
  v_membership_id uuid;
  v_factor_count smallint;
  v_verified_at timestamptz;
BEGIN
  v_user_id := app_private.current_rendo_user_id();
  IF v_user_id IS NULL OR p_token IS NULL OR length(p_token) < 32 THEN
    RAISE EXCEPTION 'invitation unavailable' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_invitation
  FROM public.school_invitations
  WHERE id = p_invitation_id
  FOR UPDATE;
  IF NOT FOUND OR v_invitation.status <> 'pending' OR v_invitation.expires_at <= now()
     OR v_invitation.token_hash <> extensions.digest(convert_to(p_token, 'UTF8'), 'sha256') THEN
    RAISE EXCEPTION 'invitation unavailable' USING ERRCODE = '42501';
  END IF;

  v_auth_email := NULLIF(current_setting('app.verified_email', true), '');
  v_auth_phone := NULLIF(current_setting('app.verified_phone', true), '');
  v_email_confirmed := CASE WHEN current_setting('app.auth_email_verified', true) = 'true' THEN now() ELSE NULL END;
  v_phone_confirmed := CASE WHEN current_setting('app.auth_phone_verified', true) = 'true' THEN now() ELSE NULL END;

  IF v_invitation.contact_type = 'email' THEN
    IF v_email_confirmed IS NULL OR lower(v_auth_email) IS DISTINCT FROM v_invitation.contact_value THEN
      RAISE EXCEPTION 'invitation unavailable' USING ERRCODE = '42501';
    END IF;
  ELSE
    IF v_phone_confirmed IS NULL OR v_auth_phone IS DISTINCT FROM v_invitation.contact_value THEN
      RAISE EXCEPTION 'invitation unavailable' USING ERRCODE = '42501';
    END IF;
  END IF;

  IF EXISTS (SELECT 1 FROM public.school_memberships
             WHERE school_id = v_invitation.school_id AND user_id = v_user_id) THEN
    RAISE EXCEPTION 'membership already exists' USING ERRCODE = '23505';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.roles r
    WHERE r.id = v_invitation.role_id AND r.role_key = 'bursar'
  ) THEN
    IF NOT app_private.requires_aal2() THEN
      RAISE EXCEPTION 'AAL2 is required' USING ERRCODE = '42501';
    END IF;
    SELECT verified_totp_factor_count, verified_at INTO v_factor_count, v_verified_at
    FROM public.user_mfa_security_state WHERE user_id = v_user_id;
    IF COALESCE(v_factor_count,0) < 2 OR v_verified_at IS NULL OR v_verified_at < now() - interval '24 hours' THEN
      RAISE EXCEPTION 'two verified TOTP factors must be attested by the server' USING ERRCODE = '42501';
    END IF;
  END IF;

  INSERT INTO public.school_memberships (school_id, user_id, status, joined_at)
  VALUES (v_invitation.school_id, v_user_id, 'active', now())
  RETURNING id INTO v_membership_id;

  INSERT INTO public.membership_roles (school_id, membership_id, role_id)
  VALUES (v_invitation.school_id, v_membership_id, v_invitation.role_id);

  UPDATE public.school_invitations
  SET status = 'accepted', accepted_by_user_id = v_user_id, accepted_at = now()
  WHERE id = v_invitation.id;

  INSERT INTO public.audit_events (school_id, actor_user_id, actor_kind, action, resource_type, resource_id, outcome)
  VALUES (v_invitation.school_id, v_user_id, 'user', 'invitation.accepted', 'school_invitation', v_invitation.id::text, 'success');

  RETURN v_membership_id;
END;
$fn$;

-- Rebind policies to the internal UID helper; no direct auth-schema access is needed.
DROP POLICY users_function_owner ON public.users;
CREATE POLICY users_function_owner ON public.users
  FOR ALL TO rendo_function_owner
  USING (auth_user_id = app_private.current_auth_uid())
  WITH CHECK (auth_user_id = app_private.current_auth_uid());

DROP POLICY platform_admins_function_owner ON public.platform_admins;
CREATE POLICY platform_admins_function_owner ON public.platform_admins
  FOR SELECT TO rendo_function_owner
  USING (auth_user_id = app_private.current_auth_uid() AND status = 'active');

DROP POLICY platform_audit_function_owner_insert ON public.platform_audit_events;
CREATE POLICY platform_audit_function_owner_insert ON public.platform_audit_events
  FOR INSERT TO rendo_function_owner
  WITH CHECK (actor_auth_user_id = app_private.current_auth_uid());

DROP POLICY users_authenticated_self_read ON public.users;
CREATE POLICY users_authenticated_self_read ON public.users
  FOR SELECT TO authenticated
  USING (id = app_private.current_rendo_user_id());

-- Auth contact verification is supplied only by the trusted server after it
-- validates the bearer token against Supabase Auth. The browser cannot set these.
REVOKE USAGE ON SCHEMA auth FROM rendo_function_owner;
REVOKE SELECT (id, email, email_confirmed_at, phone, phone_confirmed_at) ON auth.users FROM rendo_function_owner;
REVOKE EXECUTE ON FUNCTION auth.uid() FROM rendo_function_owner;
REVOKE EXECUTE ON FUNCTION auth.jwt() FROM rendo_function_owner;

COMMIT;
