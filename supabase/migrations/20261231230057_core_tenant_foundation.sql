-- Rendo core tenant foundation
-- PostgreSQL 16+. This migration is provider-neutral and intentionally does not
-- create authentication-provider tables or production credentials.
BEGIN;

CREATE SCHEMA IF NOT EXISTS app_private;

CREATE OR REPLACE FUNCTION app_private.current_school_id()
RETURNS uuid
LANGUAGE sql
STABLE
AS $$
  SELECT NULLIF(current_setting('app.current_school_id', true), '')::uuid
$$;

CREATE OR REPLACE FUNCTION app_private.current_user_id()
RETURNS uuid
LANGUAGE sql
STABLE
AS $$
  SELECT NULLIF(current_setting('app.current_user_id', true), '')::uuid
$$;

CREATE TABLE public.users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  display_name text NOT NULL CHECK (length(trim(display_name)) BETWEEN 1 AND 160),
  email text,
  email_normalized text GENERATED ALWAYS AS (lower(trim(email))) STORED,
  phone_e164 text,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT users_email_nonempty CHECK (email IS NULL OR length(trim(email)) > 3),
  CONSTRAINT users_phone_nonempty CHECK (phone_e164 IS NULL OR length(trim(phone_e164)) BETWEEN 8 AND 16),
  CONSTRAINT users_contact_required CHECK (email IS NOT NULL OR phone_e164 IS NOT NULL)
);

CREATE UNIQUE INDEX users_email_normalized_uq ON public.users (email_normalized) WHERE email_normalized IS NOT NULL;
CREATE UNIQUE INDEX users_phone_e164_uq ON public.users (phone_e164) WHERE phone_e164 IS NOT NULL;

-- External identity is separated from the user record so an auth provider can
-- be selected later without changing school-domain ownership.
CREATE TABLE public.user_auth_identities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  provider_key text NOT NULL CHECK (length(trim(provider_key)) BETWEEN 1 AND 80),
  provider_subject text NOT NULL CHECK (length(trim(provider_subject)) BETWEEN 1 AND 255),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (provider_key, provider_subject),
  UNIQUE (user_id, provider_key)
);

CREATE TABLE public.schools (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9][a-z0-9-]{1,58}[a-z0-9]$'),
  name text NOT NULL CHECK (length(trim(name)) BETWEEN 2 AND 180),
  country_code char(2) NOT NULL DEFAULT 'UG',
  timezone text NOT NULL DEFAULT 'Africa/Kampala',
  currency_code char(3) NOT NULL DEFAULT 'UGX',
  status text NOT NULL DEFAULT 'onboarding' CHECK (status IN ('onboarding', 'active', 'read_only', 'suspended', 'closed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.school_memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE RESTRICT,
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('invited', 'active', 'suspended', 'revoked')),
  joined_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (school_id, user_id),
  UNIQUE (id, school_id)
);
CREATE INDEX school_memberships_user_idx ON public.school_memberships (user_id, status);
CREATE INDEX school_memberships_school_status_idx ON public.school_memberships (school_id, status);

CREATE TABLE public.roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE RESTRICT,
  role_key text NOT NULL CHECK (role_key ~ '^[a-z][a-z0-9_]{1,79}$'),
  name text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 100),
  description text,
  is_system_role boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (school_id, role_key),
  UNIQUE (id, school_id)
);

CREATE TABLE public.permission_catalog (
  permission_key text PRIMARY KEY CHECK (permission_key ~ '^[a-z][a-z0-9_.]{2,119}$'),
  description text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.role_permissions (
  school_id uuid NOT NULL,
  role_id uuid NOT NULL,
  permission_key text NOT NULL REFERENCES public.permission_catalog(permission_key) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (role_id, permission_key),
  FOREIGN KEY (role_id, school_id) REFERENCES public.roles(id, school_id) ON DELETE CASCADE
);
CREATE INDEX role_permissions_school_idx ON public.role_permissions (school_id, permission_key);

CREATE TABLE public.membership_roles (
  school_id uuid NOT NULL,
  membership_id uuid NOT NULL,
  role_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (membership_id, role_id),
  FOREIGN KEY (membership_id, school_id) REFERENCES public.school_memberships(id, school_id) ON DELETE CASCADE,
  FOREIGN KEY (role_id, school_id) REFERENCES public.roles(id, school_id) ON DELETE CASCADE
);
CREATE INDEX membership_roles_school_role_idx ON public.membership_roles (school_id, role_id);

CREATE TABLE public.module_catalog (
  module_key text PRIMARY KEY CHECK (module_key ~ '^[a-z][a-z0-9_]{1,79}$'),
  name text NOT NULL,
  description text NOT NULL,
  is_core boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.school_modules (
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE RESTRICT,
  module_key text NOT NULL REFERENCES public.module_catalog(module_key) ON DELETE RESTRICT,
  enabled boolean NOT NULL DEFAULT false,
  settings jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(settings) = 'object'),
  enabled_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (school_id, module_key)
);

CREATE TABLE public.school_settings (
  school_id uuid PRIMARY KEY REFERENCES public.schools(id) ON DELETE RESTRICT,
  settings jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(settings) = 'object'),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE RESTRICT,
  -- Stable actor identifier is intentionally not a FK: immutable audit history must not
  -- be rewritten by user deletion or anonymisation workflows.
  actor_user_id uuid,
  actor_kind text NOT NULL CHECK (actor_kind IN ('user', 'system', 'support')),
  action text NOT NULL CHECK (length(trim(action)) BETWEEN 2 AND 160),
  resource_type text NOT NULL CHECK (length(trim(resource_type)) BETWEEN 1 AND 100),
  resource_id text,
  outcome text NOT NULL CHECK (outcome IN ('success', 'denied', 'failure')),
  reason text,
  request_id text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(metadata) = 'object'),
  occurred_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_events_school_time_idx ON public.audit_events (school_id, occurred_at DESC);
CREATE INDEX audit_events_resource_idx ON public.audit_events (school_id, resource_type, resource_id, occurred_at DESC);
CREATE INDEX audit_events_actor_idx ON public.audit_events (school_id, actor_user_id, occurred_at DESC);

CREATE TABLE public.outbox_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE RESTRICT,
  event_key text NOT NULL,
  event_version integer NOT NULL CHECK (event_version > 0),
  aggregate_type text NOT NULL,
  aggregate_id text NOT NULL,
  payload jsonb NOT NULL CHECK (jsonb_typeof(payload) = 'object'),
  occurred_at timestamptz NOT NULL DEFAULT now(),
  available_at timestamptz NOT NULL DEFAULT now(),
  published_at timestamptz,
  attempt_count integer NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  last_error text
);
CREATE INDEX outbox_events_pending_idx ON public.outbox_events (available_at, occurred_at) WHERE published_at IS NULL;
CREATE INDEX outbox_events_school_idx ON public.outbox_events (school_id, occurred_at DESC);

CREATE TABLE public.processed_events (
  consumer_key text NOT NULL,
  event_id uuid NOT NULL REFERENCES public.outbox_events(id) ON DELETE RESTRICT,
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE RESTRICT,
  processed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (consumer_key, event_id)
);

CREATE TABLE public.idempotency_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE RESTRICT,
  operation_key text NOT NULL,
  idempotency_key text NOT NULL,
  request_hash text NOT NULL,
  response_status integer,
  response_body jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  UNIQUE (school_id, operation_key, idempotency_key),
  CHECK (expires_at > created_at)
);
CREATE INDEX idempotency_records_expiry_idx ON public.idempotency_records (expires_at);

-- RLS is a second boundary in addition to server-side membership and permission
-- checks. The server must set these transaction-locally only after authenticating
-- the actor and validating an active membership. Never expose DB credentials to
-- browser clients. Missing tenant context intentionally matches no rows.
DO $$
DECLARE
  table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'school_memberships', 'roles', 'role_permissions', 'membership_roles',
    'school_modules', 'school_settings', 'audit_events', 'outbox_events',
    'processed_events', 'idempotency_records'
  ]
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', table_name);
    EXECUTE format('CREATE POLICY tenant_isolation ON public.%I USING (school_id = app_private.current_school_id()) WITH CHECK (school_id = app_private.current_school_id())', table_name);
  END LOOP;
END $$;

ALTER TABLE public.schools ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON public.schools
  USING (id = app_private.current_school_id())
  WITH CHECK (id = app_private.current_school_id());

-- Audit history is append-only for normal application roles. Privileged database
-- operators remain governed by operational controls and independent backups.
CREATE OR REPLACE FUNCTION app_private.reject_audit_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'audit_events are append-only; create a correcting event instead';
END;
$$;
CREATE TRIGGER audit_events_no_update
  BEFORE UPDATE OR DELETE ON public.audit_events
  FOR EACH ROW EXECUTE FUNCTION app_private.reject_audit_mutation();

INSERT INTO public.module_catalog (module_key, name, description, is_core) VALUES
  ('students', 'Student information', 'Learner profiles, enrolment and lifecycle', true),
  ('staff', 'Staff management', 'Staff records, assignments and HR workflows', true),
  ('academics', 'Academics', 'Academic years, terms, classes and subjects', true),
  ('attendance', 'Attendance', 'Student and staff attendance registers', true),
  ('assessments', 'Assessments and examinations', 'Assessment plans, marks, moderation and publication', true),
  ('finance', 'Finance', 'Fees, invoices, payments and accounting', true),
  ('admissions', 'Admissions', 'Applications, selection and enrolment', false),
  ('communications', 'Communications', 'Consent-aware school communications', false),
  ('library', 'Library', 'Library catalogue and circulation', false),
  ('boarding', 'Boarding', 'Hostels, rooms and allocations', false),
  ('transport', 'Transport', 'Routes, vehicles and learner transport', false),
  ('inventory', 'Inventory and procurement', 'Stock, purchasing and suppliers', false),
  ('reporting', 'Reporting and analytics', 'Operational and management reports', true)
ON CONFLICT (module_key) DO NOTHING;

INSERT INTO public.permission_catalog (permission_key, description) VALUES
  ('school.read', 'View school profile and settings'),
  ('school.manage', 'Manage school profile and settings'),
  ('memberships.read', 'View school memberships'),
  ('memberships.manage', 'Invite, suspend and manage school memberships'),
  ('roles.manage', 'Manage school roles and permissions'),
  ('modules.manage', 'Enable and configure school modules'),
  ('audit.read', 'Read school audit events'),
  ('students.read', 'View learner records'),
  ('students.create', 'Create learner records'),
  ('students.update', 'Update learner records'),
  ('students.archive', 'Archive learner records'),
  ('attendance.read', 'View attendance records'),
  ('attendance.record', 'Record attendance'),
  ('attendance.correct', 'Correct attendance with a reason'),
  ('marks.read', 'View assessment marks'),
  ('marks.enter', 'Enter assessment marks'),
  ('marks.approve', 'Approve or moderate assessment marks'),
  ('marks.publish', 'Publish assessment results'),
  ('finance.read', 'View financial records'),
  ('finance.manage', 'Manage fee structures and invoices'),
  ('finance.receipts.issue', 'Issue verified receipts'),
  ('finance.reverse', 'Reverse posted financial records'),
  ('staff.manage', 'Manage staff records and assignments'),
  ('reports.read', 'View authorised reports'),
  ('reports.export', 'Export authorised routine reports')
ON CONFLICT (permission_key) DO NOTHING;

COMMIT;
