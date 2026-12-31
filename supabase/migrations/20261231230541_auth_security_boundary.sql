-- Phase 1a: Supabase Auth identity, tenant authorization and server-only commands.
-- Forward-only adaptation. Historical db/migrations/0001-0005 remain unchanged.
BEGIN;

DO $roles$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'rendo_function_owner') THEN
    CREATE ROLE rendo_function_owner NOLOGIN NOBYPASSRLS;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'rendo_runtime') THEN
    CREATE ROLE rendo_runtime NOLOGIN NOBYPASSRLS;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'rendo_server_login') THEN
    CREATE ROLE rendo_server_login LOGIN NOINHERIT NOBYPASSRLS;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'rendo_auth_trigger_owner') THEN
    CREATE ROLE rendo_auth_trigger_owner NOLOGIN NOBYPASSRLS;
  END IF;
END
$roles$;

GRANT rendo_runtime TO rendo_server_login;
-- Supabase's migration connection is the postgres role, which must be able to
-- transfer function ownership to these non-login owner roles.
GRANT rendo_function_owner, rendo_auth_trigger_owner TO postgres;
GRANT USAGE, CREATE ON SCHEMA app_private TO rendo_function_owner;
GRANT USAGE ON SCHEMA public, app_private, auth TO rendo_runtime, rendo_function_owner;
GRANT USAGE ON SCHEMA public, app_private TO rendo_auth_trigger_owner;
GRANT CREATE ON SCHEMA app_private TO rendo_auth_trigger_owner;
GRANT USAGE ON SCHEMA app_private TO authenticated, supabase_auth_admin;

-- Auth identity is canonical. The profile trigger inserts only auth_user_id.
ALTER TABLE public.users
  ADD COLUMN auth_user_id uuid UNIQUE REFERENCES auth.users(id) ON DELETE RESTRICT;
ALTER TABLE public.users ALTER COLUMN display_name DROP NOT NULL;
ALTER TABLE public.users DROP CONSTRAINT users_contact_required;
DO $profile_link$
BEGIN
  IF EXISTS (SELECT 1 FROM public.users WHERE auth_user_id IS NULL) THEN
    RAISE EXCEPTION 'Existing Rendo users must be explicitly linked to Auth before this migration can continue';
  END IF;
END
$profile_link$;
ALTER TABLE public.users ALTER COLUMN auth_user_id SET NOT NULL;

CREATE TABLE public.platform_admins (
  auth_user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
  created_by_auth_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  approved_by_auth_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (created_by_auth_user_id <> auth_user_id),
  CHECK (approved_by_auth_user_id <> auth_user_id),
  CHECK (created_by_auth_user_id <> approved_by_auth_user_id)
);

CREATE TABLE public.school_creation_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  proposed_slug text NOT NULL CHECK (proposed_slug ~ '^[a-z0-9][a-z0-9-]{1,58}[a-z0-9]$'),
  proposed_name text NOT NULL CHECK (length(trim(proposed_name)) BETWEEN 2 AND 180),
  country_code char(2) NOT NULL DEFAULT 'UG',
  district text CHECK (district IS NULL OR length(trim(district)) BETWEEN 2 AND 100),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'withdrawn')),
  decision_reason text,
  decided_by_auth_user_id uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  decided_at timestamptz,
  created_school_id uuid REFERENCES public.schools(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((status = 'pending' AND decided_at IS NULL AND decided_by_auth_user_id IS NULL) OR (status <> 'pending' AND decided_at IS NOT NULL AND decided_by_auth_user_id IS NOT NULL)),
  CHECK (decision_reason IS NULL OR length(trim(decision_reason)) BETWEEN 5 AND 500)
);
CREATE UNIQUE INDEX school_creation_requests_pending_slug_uq
  ON public.school_creation_requests (proposed_slug) WHERE status = 'pending';

CREATE TABLE public.school_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE RESTRICT,
  role_id uuid NOT NULL,
  contact_type text NOT NULL CHECK (contact_type IN ('email', 'phone')),
  contact_value text NOT NULL,
  token_hash bytea NOT NULL UNIQUE CHECK (octet_length(token_hash) = 32),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'revoked', 'expired')),
  invited_by_user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  accepted_by_user_id uuid REFERENCES public.users(id) ON DELETE RESTRICT,
  expires_at timestamptz NOT NULL,
  accepted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (role_id, school_id) REFERENCES public.roles(id, school_id) ON DELETE RESTRICT,
  CHECK ((contact_type = 'email' AND contact_value = lower(trim(contact_value)) AND contact_value ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$')
      OR (contact_type = 'phone' AND contact_value ~ '^\+[1-9][0-9]{7,14}$')),
  CHECK ((status = 'accepted' AND accepted_by_user_id IS NOT NULL AND accepted_at IS NOT NULL)
      OR (status <> 'accepted' AND accepted_by_user_id IS NULL AND accepted_at IS NULL)),
  CHECK (expires_at > created_at)
);
CREATE UNIQUE INDEX school_invitations_pending_contact_uq
  ON public.school_invitations (school_id, contact_type, contact_value)
  WHERE status = 'pending';

CREATE TABLE public.user_mfa_security_state (
  user_id uuid PRIMARY KEY REFERENCES public.users(id) ON DELETE RESTRICT,
  verified_totp_factor_count smallint NOT NULL DEFAULT 0 CHECK (verified_totp_factor_count BETWEEN 0 AND 10),
  verified_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((verified_totp_factor_count >= 2 AND verified_at IS NOT NULL) OR verified_totp_factor_count < 2)
);

CREATE TABLE public.platform_audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_auth_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  action text NOT NULL CHECK (length(trim(action)) BETWEEN 2 AND 160),
  resource_type text NOT NULL CHECK (length(trim(resource_type)) BETWEEN 1 AND 100),
  resource_id text,
  outcome text NOT NULL CHECK (outcome IN ('success','denied','failure')),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(metadata) = 'object'),
  occurred_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX platform_audit_events_time_idx ON public.platform_audit_events (occurred_at DESC);
CREATE TRIGGER platform_audit_events_append_only
  BEFORE UPDATE OR DELETE ON public.platform_audit_events
  FOR EACH ROW EXECUTE FUNCTION app_private.reject_audit_mutation();

INSERT INTO public.permission_catalog (permission_key, description) VALUES
  ('students.guardians.read', 'View guardian contact and relationship records'),
  ('academics.read', 'View school academic structure and enrolments')
ON CONFLICT (permission_key) DO NOTHING;

-- Helpers are safe, narrow and callable by authenticated RLS evaluation.
CREATE OR REPLACE FUNCTION app_private.requested_school_id()
RETURNS uuid
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_headers jsonb;
  v_value text;
BEGIN
  v_headers := NULLIF(current_setting('request.headers', true), '')::jsonb;
  v_value := COALESCE(
    NULLIF(v_headers ->> 'x-school-id', ''),
    NULLIF(current_setting('app.requested_school_id', true), '')
  );
  IF v_value IS NULL THEN
    RETURN NULL;
  END IF;
  RETURN v_value::uuid;
EXCEPTION
  WHEN OTHERS THEN
    RETURN NULL;
END;
$fn$;

CREATE OR REPLACE FUNCTION app_private.current_rendo_user_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT u.id
  FROM public.users AS u
  WHERE u.auth_user_id = auth.uid()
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
    WHERE pa.auth_user_id = auth.uid() AND pa.status = 'active'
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
      AND u.auth_user_id = auth.uid()
      AND u.status = 'active'
  )
$fn$;

CREATE OR REPLACE FUNCTION app_private.has_school_permission(p_school_id uuid, p_permission_key text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT p_school_id IS NOT NULL
    AND p_permission_key IS NOT NULL
    AND app_private.is_active_member(p_school_id)
    AND EXISTS (
      SELECT 1
      FROM public.school_memberships AS m
      JOIN public.membership_roles AS mr
        ON mr.membership_id = m.id AND mr.school_id = m.school_id
      JOIN public.role_permissions AS rp
        ON rp.role_id = mr.role_id AND rp.school_id = mr.school_id
      WHERE m.school_id = p_school_id
        AND m.status = 'active'
        AND rp.permission_key = p_permission_key
        AND m.user_id = app_private.current_rendo_user_id()
    )
$fn$;

CREATE OR REPLACE FUNCTION app_private.has_module(p_school_id uuid, p_module_key text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT p_school_id IS NOT NULL
    AND p_module_key IS NOT NULL
    AND app_private.is_active_member(p_school_id)
    AND EXISTS (
      SELECT 1 FROM public.school_modules AS sm
      WHERE sm.school_id = p_school_id
        AND sm.module_key = p_module_key
        AND sm.enabled = true
    )
$fn$;

CREATE OR REPLACE FUNCTION app_private.requires_aal2()
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $fn$
  SELECT COALESCE(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
$fn$;

-- Preserve the historical function names while removing trust in app.current_* GUCs.
CREATE OR REPLACE FUNCTION app_private.current_school_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT app_private.requested_school_id()
$fn$;

CREATE OR REPLACE FUNCTION app_private.current_user_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT app_private.current_rendo_user_id()
$fn$;

CREATE OR REPLACE FUNCTION app_private.assert_actor_permission_and_mfa(
  p_school_id uuid,
  p_permission_key text,
  p_force_mfa boolean DEFAULT false
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_user_id uuid;
  v_school_status text;
  v_privileged boolean;
  v_factor_count smallint;
  v_verified_at timestamptz;
BEGIN
  v_user_id := app_private.current_rendo_user_id();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'authentication required' USING ERRCODE = '42501';
  END IF;

  IF app_private.requested_school_id() IS DISTINCT FROM p_school_id
     OR NOT app_private.is_active_member(p_school_id)
     OR NOT app_private.has_school_permission(p_school_id, p_permission_key) THEN
    RAISE EXCEPTION 'permission denied' USING ERRCODE = '42501';
  END IF;

  SELECT s.status INTO v_school_status
  FROM public.schools AS s
  WHERE s.id = p_school_id;
  IF v_school_status IS DISTINCT FROM 'active' THEN
    RAISE EXCEPTION 'school is not active for this operation' USING ERRCODE = '42501';
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.school_memberships AS m
    JOIN public.membership_roles AS mr ON mr.membership_id = m.id AND mr.school_id = m.school_id
    JOIN public.roles AS r ON r.id = mr.role_id AND r.school_id = mr.school_id
    WHERE m.school_id = p_school_id
      AND m.user_id = v_user_id
      AND m.status = 'active'
      AND r.role_key IN ('owner', 'bursar')
  ) INTO v_privileged;

  IF p_force_mfa OR v_privileged OR app_private.is_platform_admin() THEN
    IF NOT app_private.requires_aal2() THEN
      RAISE EXCEPTION 'AAL2 is required' USING ERRCODE = '42501';
    END IF;
    SELECT mfa.verified_totp_factor_count, mfa.verified_at
      INTO v_factor_count, v_verified_at
    FROM public.user_mfa_security_state AS mfa
    WHERE mfa.user_id = v_user_id;
    IF COALESCE(v_factor_count, 0) < 2
       OR v_verified_at IS NULL
       OR v_verified_at < now() - interval '24 hours' THEN
      RAISE EXCEPTION 'two verified TOTP factors must be attested by the server' USING ERRCODE = '42501';
    END IF;
  END IF;

  RETURN v_user_id;
END;
$fn$;

-- Auth trigger has a dedicated owner with INSERT on one profile table only.
CREATE OR REPLACE FUNCTION app_private.on_auth_user_created()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  INSERT INTO public.users (auth_user_id)
  VALUES (NEW.id)
  ON CONFLICT (auth_user_id) DO NOTHING;
  RETURN NEW;
END;
$fn$;
ALTER FUNCTION app_private.on_auth_user_created() OWNER TO rendo_auth_trigger_owner;
GRANT INSERT ON public.users TO rendo_auth_trigger_owner;
CREATE POLICY auth_trigger_profile_insert ON public.users
  FOR INSERT TO rendo_auth_trigger_owner
  WITH CHECK (auth_user_id IS NOT NULL);

DROP TRIGGER IF EXISTS rendo_auth_user_profile_created ON auth.users;
CREATE TRIGGER rendo_auth_user_profile_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION app_private.on_auth_user_created();
GRANT EXECUTE ON FUNCTION app_private.on_auth_user_created() TO supabase_auth_admin;

-- Request a school; approval and provisioning are separate, audited operations.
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
  SELECT (u.email_confirmed_at IS NOT NULL OR u.phone_confirmed_at IS NOT NULL)
    INTO v_verified
  FROM auth.users AS u WHERE u.id = auth.uid();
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
  VALUES (auth.uid(), 'school_creation.requested', 'school_creation_request', v_request_id::text, 'success');
  RETURN v_request_id;
END;
$fn$;

-- The platform-admin record is deliberately not writable by application roles.
-- Bootstrap it out-of-band with two distinct operators after identity proofing.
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
      decided_by_auth_user_id = auth.uid(),
      decided_at = now(),
      created_school_id = v_school_id
  WHERE id = v_request.id;

  INSERT INTO public.audit_events (school_id, actor_user_id, actor_kind, action, resource_type, resource_id, outcome)
  VALUES (v_school_id, app_private.current_rendo_user_id(), 'user', 'school.created', 'school', v_school_id::text, 'success');

  INSERT INTO public.platform_audit_events (actor_auth_user_id, action, resource_type, resource_id, outcome, metadata)
  VALUES (auth.uid(), 'school_creation.approved', 'school_creation_request', v_request.id::text, 'success',
          jsonb_build_object('school_id', v_school_id));

  INSERT INTO public.outbox_events (school_id, event_key, event_version, aggregate_type, aggregate_id, payload)
  VALUES (v_school_id, 'school.created', 1, 'school', v_school_id::text,
          jsonb_build_object('school_id', v_school_id, 'created_by', v_request.requester_user_id));

  RETURN v_school_id;
END;
$fn$;

CREATE OR REPLACE FUNCTION app_private.create_school_invitation(
  p_school_id uuid,
  p_contact_type text,
  p_contact_value text,
  p_role_key text,
  p_token_hash bytea,
  p_expires_at timestamptz
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_actor uuid;
  v_role_id uuid;
  v_invitation_id uuid;
  v_contact text;
BEGIN
  v_actor := app_private.assert_actor_permission_and_mfa(p_school_id, 'memberships.manage', false);
  IF p_role_key = 'owner' THEN RAISE EXCEPTION 'owner assignment requires the controlled transfer process'; END IF;
  IF p_contact_type NOT IN ('email','phone') OR octet_length(p_token_hash) <> 32
     OR p_expires_at <= now() OR p_expires_at > now() + interval '7 days' THEN
    RAISE EXCEPTION 'invalid invitation details';
  END IF;
  v_contact := CASE WHEN p_contact_type = 'email' THEN lower(trim(p_contact_value)) ELSE trim(p_contact_value) END;
  IF (p_contact_type = 'email' AND v_contact !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$')
     OR (p_contact_type = 'phone' AND v_contact !~ '^\+[1-9][0-9]{7,14}$') THEN
    RAISE EXCEPTION 'invalid invitation contact';
  END IF;
  SELECT id INTO v_role_id FROM public.roles
  WHERE school_id = p_school_id AND role_key = p_role_key;
  IF v_role_id IS NULL THEN RAISE EXCEPTION 'role unavailable'; END IF;

  UPDATE public.school_invitations
  SET status = 'expired'
  WHERE school_id = p_school_id AND contact_type = p_contact_type
    AND contact_value = v_contact AND status = 'pending' AND expires_at <= now();

  INSERT INTO public.school_invitations (
    school_id, role_id, contact_type, contact_value, token_hash, invited_by_user_id, expires_at
  ) VALUES (
    p_school_id, v_role_id, p_contact_type, v_contact, p_token_hash, v_actor, p_expires_at
  ) RETURNING id INTO v_invitation_id;

  INSERT INTO public.audit_events (school_id, actor_user_id, actor_kind, action, resource_type, resource_id, outcome)
  VALUES (p_school_id, v_actor, 'user', 'invitation.created', 'school_invitation', v_invitation_id::text, 'success');
  RETURN v_invitation_id;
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

  SELECT email, email_confirmed_at, phone, phone_confirmed_at
    INTO v_auth_email, v_email_confirmed, v_auth_phone, v_phone_confirmed
  FROM auth.users WHERE id = auth.uid();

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

  SELECT user_id INTO v_target_user_id
  FROM public.school_memberships
  WHERE id = p_membership_id AND school_id = p_school_id AND status = 'active'
  FOR UPDATE;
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

-- Called only after the server has checked the Auth API's verified TOTP factor list.
CREATE OR REPLACE FUNCTION app_private.record_mfa_factor_attestation(p_verified_totp_count smallint)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_user_id uuid;
BEGIN
  v_user_id := app_private.current_rendo_user_id();
  IF v_user_id IS NULL OR NOT app_private.requires_aal2() OR p_verified_totp_count < 2 OR p_verified_totp_count > 10 THEN
    RAISE EXCEPTION 'server-verified AAL2 session with two TOTP factors required' USING ERRCODE = '42501';
  END IF;
  INSERT INTO public.user_mfa_security_state (user_id, verified_totp_factor_count, verified_at, updated_at)
  VALUES (v_user_id, p_verified_totp_count, now(), now())
  ON CONFLICT (user_id) DO UPDATE
    SET verified_totp_factor_count = EXCLUDED.verified_totp_factor_count,
        verified_at = EXCLUDED.verified_at,
        updated_at = now();
END;
$fn$;

-- Reassign existing private functions to a non-login, non-bypass owner.
DO $owners$
DECLARE
  v_function regprocedure;
BEGIN
  FOR v_function IN
    SELECT p.oid::regprocedure
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'app_private'
      AND p.proname <> 'on_auth_user_created'
  LOOP
    EXECUTE format('ALTER FUNCTION %s OWNER TO rendo_function_owner', v_function);
  END LOOP;
END
$owners$;

ALTER FUNCTION app_private.requested_school_id() OWNER TO rendo_function_owner;
ALTER FUNCTION app_private.current_rendo_user_id() OWNER TO rendo_function_owner;
ALTER FUNCTION app_private.is_platform_admin() OWNER TO rendo_function_owner;
ALTER FUNCTION app_private.is_active_member(uuid) OWNER TO rendo_function_owner;
ALTER FUNCTION app_private.has_school_permission(uuid, text) OWNER TO rendo_function_owner;
ALTER FUNCTION app_private.has_module(uuid, text) OWNER TO rendo_function_owner;
ALTER FUNCTION app_private.requires_aal2() OWNER TO rendo_function_owner;
ALTER FUNCTION app_private.current_school_id() OWNER TO rendo_function_owner;
ALTER FUNCTION app_private.current_user_id() OWNER TO rendo_function_owner;
ALTER FUNCTION app_private.assert_actor_permission_and_mfa(uuid, text, boolean) OWNER TO rendo_function_owner;
ALTER FUNCTION app_private.request_school_creation(text, text, text) OWNER TO rendo_function_owner;
ALTER FUNCTION app_private.approve_school_creation(uuid) OWNER TO rendo_function_owner;
ALTER FUNCTION app_private.create_school_invitation(uuid, text, text, text, bytea, timestamptz) OWNER TO rendo_function_owner;
ALTER FUNCTION app_private.accept_school_invitation(uuid, text) OWNER TO rendo_function_owner;
ALTER FUNCTION app_private.change_member_role(uuid, uuid, text) OWNER TO rendo_function_owner;
ALTER FUNCTION app_private.record_mfa_factor_attestation(smallint) OWNER TO rendo_function_owner;

-- Restrict every public table. Policies are rebuilt below, not layered over the
-- legacy app.current_school_id policies.
DO $rls$
DECLARE
  v_table record;
  v_policy record;
BEGIN
  FOR v_table IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', v_table.tablename);
    EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', v_table.tablename);
    FOR v_policy IN SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = v_table.tablename LOOP
      EXECUTE format('DROP POLICY %I ON public.%I', v_policy.policyname, v_table.tablename);
    END LOOP;
  END LOOP;
END
$rls$;

-- Private function-owner policies. The role cannot log in or bypass RLS; every
-- exposed command still performs explicit actor, permission, scope and MFA checks.
CREATE POLICY auth_trigger_profile_insert ON public.users
  FOR INSERT TO rendo_auth_trigger_owner WITH CHECK (auth_user_id IS NOT NULL);

CREATE POLICY users_function_owner ON public.users
  FOR ALL TO rendo_function_owner
  USING (auth_user_id = auth.uid())
  WITH CHECK (auth_user_id = auth.uid());

CREATE POLICY identities_function_owner ON public.user_auth_identities
  FOR ALL TO rendo_function_owner
  USING (user_id = app_private.current_rendo_user_id())
  WITH CHECK (user_id = app_private.current_rendo_user_id());

CREATE POLICY platform_admins_function_owner ON public.platform_admins
  FOR SELECT TO rendo_function_owner
  USING (auth_user_id = auth.uid() AND status = 'active');

CREATE POLICY platform_audit_function_owner_insert ON public.platform_audit_events
  FOR INSERT TO rendo_function_owner
  WITH CHECK (actor_auth_user_id = auth.uid());
CREATE POLICY platform_audit_function_owner_select ON public.platform_audit_events
  FOR SELECT TO rendo_function_owner
  USING (app_private.is_platform_admin());

CREATE POLICY school_requests_function_owner_select ON public.school_creation_requests
  FOR SELECT TO rendo_function_owner
  USING (requester_user_id = app_private.current_rendo_user_id() OR app_private.is_platform_admin());
CREATE POLICY school_requests_function_owner_insert ON public.school_creation_requests
  FOR INSERT TO rendo_function_owner
  WITH CHECK (requester_user_id = app_private.current_rendo_user_id());
CREATE POLICY school_requests_function_owner_update ON public.school_creation_requests
  FOR UPDATE TO rendo_function_owner
  USING (app_private.is_platform_admin())
  WITH CHECK (app_private.is_platform_admin());

CREATE POLICY invitations_function_owner ON public.school_invitations
  FOR ALL TO rendo_function_owner
  USING (true) WITH CHECK (true);

CREATE POLICY mfa_state_function_owner ON public.user_mfa_security_state
  FOR ALL TO rendo_function_owner
  USING (
    user_id = app_private.current_rendo_user_id()
    OR app_private.is_platform_admin()
    OR EXISTS (
      SELECT 1 FROM public.school_memberships AS m
      WHERE m.user_id = user_mfa_security_state.user_id
        AND m.school_id = app_private.requested_school_id()
        AND m.status = 'active'
    )
  )
  WITH CHECK (user_id = app_private.current_rendo_user_id());

CREATE POLICY schools_function_owner ON public.schools
  FOR ALL TO rendo_function_owner
  USING (app_private.is_active_member(id) OR app_private.is_platform_admin())
  WITH CHECK (app_private.is_platform_admin());

CREATE POLICY memberships_function_owner ON public.school_memberships
  FOR ALL TO rendo_function_owner
  USING (
    school_id = app_private.requested_school_id()
    OR user_id = app_private.current_rendo_user_id()
    OR app_private.is_platform_admin()
  )
  WITH CHECK (
    school_id = app_private.requested_school_id()
    OR user_id = app_private.current_rendo_user_id()
    OR app_private.is_platform_admin()
  );

CREATE POLICY permission_catalog_function_owner ON public.permission_catalog
  FOR ALL TO rendo_function_owner USING (true) WITH CHECK (true);
CREATE POLICY module_catalog_function_owner ON public.module_catalog
  FOR ALL TO rendo_function_owner USING (true) WITH CHECK (true);

DO $tenant_policies$
DECLARE
  v_table record;
BEGIN
  FOR v_table IN
    SELECT c.relname AS table_name
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    JOIN pg_attribute a ON a.attrelid = c.oid AND a.attname = 'school_id' AND NOT a.attisdropped
    WHERE n.nspname = 'public' AND c.relkind = 'r'
      AND c.relname NOT IN ('school_memberships','school_invitations')
  LOOP
    EXECUTE format(
      'CREATE POLICY function_owner_school_scope ON public.%I FOR ALL TO rendo_function_owner USING (school_id = app_private.requested_school_id() OR app_private.is_platform_admin() OR app_private.is_active_member(school_id)) WITH CHECK (school_id = app_private.requested_school_id() OR app_private.is_platform_admin() OR app_private.is_active_member(school_id))',
      v_table.table_name
    );
  END LOOP;
END
$tenant_policies$;

CREATE POLICY permission_catalog_authenticated_read ON public.permission_catalog
  FOR SELECT TO authenticated USING (true);
CREATE POLICY module_catalog_authenticated_read ON public.module_catalog
  FOR SELECT TO authenticated USING (true);
CREATE POLICY users_authenticated_self_read ON public.users
  FOR SELECT TO authenticated USING (auth_user_id = auth.uid());
CREATE POLICY roles_invitation_lookup ON public.roles
  FOR SELECT TO rendo_function_owner
  USING (EXISTS (SELECT 1 FROM public.school_invitations AS si WHERE si.role_id = roles.id AND si.status = 'pending'));
CREATE POLICY schools_authenticated_member_read ON public.schools
  FOR SELECT TO authenticated USING (app_private.is_active_member(id));
CREATE POLICY memberships_authenticated_self_read ON public.school_memberships
  FOR SELECT TO authenticated USING (user_id = app_private.current_rendo_user_id());
CREATE POLICY roles_authenticated_member_read ON public.roles
  FOR SELECT TO authenticated USING (
    app_private.is_active_member(school_id)
    AND app_private.has_school_permission(school_id, 'memberships.read')
  );
CREATE POLICY role_permissions_authenticated_member_read ON public.role_permissions
  FOR SELECT TO authenticated USING (
    app_private.is_active_member(school_id)
    AND app_private.has_school_permission(school_id, 'memberships.read')
  );
CREATE POLICY membership_roles_authenticated_member_read ON public.membership_roles
  FOR SELECT TO authenticated USING (
    app_private.is_active_member(school_id)
    AND app_private.has_school_permission(school_id, 'memberships.read')
  );
CREATE POLICY school_modules_authenticated_member_read ON public.school_modules
  FOR SELECT TO authenticated USING (app_private.is_active_member(school_id));

DO $read_policies$
DECLARE
  v_table text;
BEGIN
  FOREACH v_table IN ARRAY ARRAY['students','student_guardians','student_status_events']
  LOOP
    EXECUTE format('CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING (app_private.has_school_permission(school_id, ''students.read''))', v_table || '_authenticated_read', v_table);
  END LOOP;
  CREATE POLICY guardians_authenticated_read ON public.guardians
    FOR SELECT TO authenticated USING (app_private.has_school_permission(school_id, 'students.guardians.read'));
  CREATE POLICY student_id_settings_authenticated_read ON public.student_id_settings
    FOR SELECT TO authenticated USING (
      app_private.has_school_permission(school_id, 'students.read')
      OR app_private.has_school_permission(school_id, 'students.id_settings.manage')
    );
  FOREACH v_table IN ARRAY ARRAY['student_card_templates','student_card_issues','student_card_events']
  LOOP
    EXECUTE format('CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING (app_private.has_school_permission(school_id, ''students.cards.read''))', v_table || '_authenticated_read', v_table);
  END LOOP;
  FOREACH v_table IN ARRAY ARRAY['academic_years','academic_terms','class_levels','classes','streams','subjects','class_subjects']
  LOOP
    EXECUTE format('CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING (app_private.has_school_permission(school_id, ''academics.read''))', v_table || '_authenticated_read', v_table);
  END LOOP;
  FOREACH v_table IN ARRAY ARRAY['student_enrolments','student_enrolment_events','student_enrolment_placement_events']
  LOOP
    EXECUTE format('CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING (app_private.has_school_permission(school_id, ''students.enrolments.read''))', v_table || '_authenticated_read', v_table);
  END LOOP;
END
$read_policies$;

-- Revoke broad defaults first. Authenticated receives SELECT only on reviewed,
-- non-sensitive relations. No client role receives table writes.
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC, anon, authenticated;
GRANT SELECT ON
  public.permission_catalog, public.module_catalog,
  public.schools, public.school_memberships, public.roles, public.role_permissions,
  public.membership_roles, public.school_modules,
  public.students, public.guardians, public.student_guardians, public.student_status_events,
  public.student_id_settings, public.student_card_templates, public.student_card_issues, public.student_card_events,
  public.academic_years, public.academic_terms, public.class_levels, public.classes, public.streams,
  public.subjects, public.class_subjects, public.student_enrolments,
  public.student_enrolment_events, public.student_enrolment_placement_events
TO authenticated;
GRANT SELECT (id, display_name, created_at, updated_at) ON public.users TO authenticated;

REVOKE ALL ON SCHEMA app_private FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA app_private TO authenticated, rendo_runtime, rendo_function_owner, rendo_auth_trigger_owner, supabase_auth_admin;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA app_private TO rendo_function_owner;
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA app_private FROM PUBLIC, anon, authenticated, rendo_runtime;
GRANT EXECUTE ON FUNCTION app_private.current_rendo_user_id() TO authenticated;
GRANT EXECUTE ON FUNCTION app_private.requested_school_id() TO authenticated;
GRANT EXECUTE ON FUNCTION app_private.is_active_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION app_private.has_school_permission(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION app_private.has_module(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION app_private.requires_aal2() TO authenticated;

GRANT EXECUTE ON FUNCTION app_private.request_school_creation(text, text, text) TO rendo_runtime;
GRANT EXECUTE ON FUNCTION app_private.approve_school_creation(uuid) TO rendo_runtime;
GRANT EXECUTE ON FUNCTION app_private.create_school_invitation(uuid, text, text, text, bytea, timestamptz) TO rendo_runtime;
GRANT EXECUTE ON FUNCTION app_private.accept_school_invitation(uuid, text) TO rendo_runtime;
GRANT EXECUTE ON FUNCTION app_private.change_member_role(uuid, uuid, text) TO rendo_runtime;
GRANT EXECUTE ON FUNCTION app_private.record_mfa_factor_attestation(smallint) TO rendo_runtime;

GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO rendo_function_owner;
REVOKE INSERT, UPDATE, DELETE ON public.platform_admins FROM rendo_function_owner;
GRANT SELECT (id, email, email_confirmed_at, phone, phone_confirmed_at) ON auth.users TO rendo_function_owner;
GRANT USAGE ON SCHEMA extensions TO rendo_function_owner;
GRANT EXECUTE ON FUNCTION extensions.digest(bytea, text) TO rendo_function_owner;
GRANT EXECUTE ON FUNCTION auth.uid() TO rendo_function_owner;
GRANT EXECUTE ON FUNCTION auth.jwt() TO rendo_function_owner;
GRANT INSERT ON public.users TO rendo_auth_trigger_owner;

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL ON TABLES FROM PUBLIC, anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA app_private
  REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA app_private
  GRANT EXECUTE ON FUNCTIONS TO rendo_function_owner;

COMMIT;
