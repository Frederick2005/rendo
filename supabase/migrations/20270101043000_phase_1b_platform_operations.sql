-- Phase 1b: subscriptions, module entitlements, support access and full exports.
-- This migration intentionally does not add school-fee collection. Rendo must not
-- hold school funds; parent fee collection remains a separate provider-settled flow.

ALTER TABLE public.platform_admins
  ADD COLUMN IF NOT EXISTS admin_role text NOT NULL DEFAULT 'platform_admin';

ALTER TABLE public.platform_admins
  DROP CONSTRAINT IF EXISTS platform_admins_admin_role_check;
ALTER TABLE public.platform_admins
  ADD CONSTRAINT platform_admins_admin_role_check
  CHECK (admin_role IN ('platform_owner', 'platform_admin', 'support'));

CREATE UNIQUE INDEX IF NOT EXISTS platform_admins_one_active_owner
  ON public.platform_admins (admin_role)
  WHERE status = 'active' AND admin_role = 'platform_owner';

INSERT INTO public.permission_catalog (permission_key, description)
VALUES
  ('subscriptions.read', 'View the school subscription and invoices'),
  ('subscriptions.manage', 'Manage school subscription and renewal'),
  ('support.access.approve', 'Approve or revoke time-limited read-only support access'),
  ('exports.request', 'Request a full school data export')
ON CONFLICT (permission_key) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.subscription_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_key text NOT NULL UNIQUE,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  currency_code character(3) NOT NULL DEFAULT 'UGX',
  amount_minor bigint NOT NULL DEFAULT 0 CHECK (amount_minor >= 0),
  currency_exponent smallint NOT NULL DEFAULT 0 CHECK (currency_exponent BETWEEN 0 AND 3),
  billing_interval text NOT NULL DEFAULT 'monthly'
    CHECK (billing_interval IN ('monthly', 'termly', 'annually')),
  trial_days smallint NOT NULL DEFAULT 0 CHECK (trial_days BETWEEN 0 AND 90),
  grace_days smallint NOT NULL DEFAULT 14 CHECK (grace_days BETWEEN 0 AND 60),
  read_only_days smallint NOT NULL DEFAULT 14 CHECK (read_only_days BETWEEN 0 AND 90),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.subscription_plan_modules (
  plan_id uuid NOT NULL REFERENCES public.subscription_plans(id) ON DELETE RESTRICT,
  module_key text NOT NULL REFERENCES public.module_catalog(module_key) ON DELETE RESTRICT,
  enabled boolean NOT NULL DEFAULT true,
  PRIMARY KEY (plan_id, module_key)
);

CREATE TABLE IF NOT EXISTS public.module_dependencies (
  module_key text NOT NULL REFERENCES public.module_catalog(module_key) ON DELETE RESTRICT,
  depends_on_module_key text NOT NULL REFERENCES public.module_catalog(module_key) ON DELETE RESTRICT,
  PRIMARY KEY (module_key, depends_on_module_key),
  CHECK (module_key <> depends_on_module_key)
);

INSERT INTO public.module_dependencies (module_key, depends_on_module_key)
VALUES
  ('admissions', 'students'),
  ('assessments', 'academics'),
  ('assessments', 'students'),
  ('attendance', 'academics'),
  ('attendance', 'students'),
  ('boarding', 'students'),
  ('communications', 'students'),
  ('library', 'students'),
  ('transport', 'students')
ON CONFLICT DO NOTHING;

CREATE TABLE IF NOT EXISTS public.school_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL UNIQUE REFERENCES public.schools(id) ON DELETE RESTRICT,
  plan_id uuid NOT NULL REFERENCES public.subscription_plans(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'trial'
    CHECK (status IN ('trial', 'active', 'past_due', 'read_only', 'suspended', 'cancelled')),
  started_at timestamptz NOT NULL DEFAULT now(),
  trial_ends_at timestamptz,
  current_period_start timestamptz,
  current_period_end timestamptz,
  grace_ends_at timestamptz,
  read_only_until timestamptz,
  cancel_at_period_end boolean NOT NULL DEFAULT false,
  cancelled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (current_period_end IS NULL OR current_period_start IS NULL OR current_period_end >= current_period_start),
  CHECK (trial_ends_at IS NULL OR trial_ends_at >= started_at),
  CHECK (grace_ends_at IS NULL OR current_period_end IS NULL OR grace_ends_at >= current_period_end),
  CHECK (read_only_until IS NULL OR grace_ends_at IS NULL OR read_only_until >= grace_ends_at)
);

CREATE TABLE IF NOT EXISTS public.subscription_invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE RESTRICT,
  subscription_id uuid NOT NULL REFERENCES public.school_subscriptions(id) ON DELETE RESTRICT,
  invoice_number text NOT NULL UNIQUE,
  amount_minor bigint NOT NULL CHECK (amount_minor >= 0),
  currency_code character(3) NOT NULL,
  period_start timestamptz NOT NULL,
  period_end timestamptz NOT NULL,
  due_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'issued'
    CHECK (status IN ('draft', 'issued', 'overdue', 'paid', 'void')),
  issued_at timestamptz NOT NULL DEFAULT now(),
  paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (subscription_id, period_start, period_end),
  CHECK (period_end > period_start)
);

CREATE TABLE IF NOT EXISTS public.subscription_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE RESTRICT,
  subscription_id uuid NOT NULL REFERENCES public.school_subscriptions(id) ON DELETE RESTRICT,
  actor_auth_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  event_key text NOT NULL,
  previous_status text,
  new_status text,
  reason text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  occurred_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.support_access_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE RESTRICT,
  requested_by_auth_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  reason text NOT NULL CHECK (length(btrim(reason)) BETWEEN 10 AND 1000),
  scope text[] NOT NULL CHECK (cardinality(scope) BETWEEN 1 AND 10),
  requested_duration_minutes smallint NOT NULL DEFAULT 60
    CHECK (requested_duration_minutes BETWEEN 15 AND 240),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'denied', 'cancelled', 'expired', 'revoked')),
  decided_by_user_id uuid REFERENCES public.users(id) ON DELETE SET NULL,
  decided_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (scope <@ ARRAY[
    'school.read', 'students.read', 'academics.read', 'attendance.read',
    'finance.read', 'reports.read', 'audit.read'
  ]::text[])
);

CREATE TABLE IF NOT EXISTS public.support_access_grants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL UNIQUE REFERENCES public.support_access_requests(id) ON DELETE RESTRICT,
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE RESTRICT,
  support_auth_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  approved_by_user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  scope text[] NOT NULL CHECK (cardinality(scope) BETWEEN 1 AND 10),
  starts_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  read_only boolean NOT NULL DEFAULT true CHECK (read_only = true),
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (expires_at > starts_at AND expires_at <= starts_at + interval '4 hours'),
  CHECK (scope <@ ARRAY[
    'school.read', 'students.read', 'academics.read', 'attendance.read',
    'finance.read', 'reports.read', 'audit.read'
  ]::text[])
);

CREATE TABLE IF NOT EXISTS public.support_access_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE RESTRICT,
  request_id uuid REFERENCES public.support_access_requests(id) ON DELETE RESTRICT,
  grant_id uuid REFERENCES public.support_access_grants(id) ON DELETE RESTRICT,
  actor_auth_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  event_key text NOT NULL,
  resource_type text,
  resource_id text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  occurred_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.school_export_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE RESTRICT,
  requested_by_user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  reason text NOT NULL CHECK (length(btrim(reason)) BETWEEN 10 AND 1000),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'denied', 'processing', 'ready', 'released', 'failed', 'cancelled')),
  reviewed_by_auth_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  rejection_reason text,
  released_by_auth_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  released_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.school_export_artifacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL UNIQUE REFERENCES public.school_export_requests(id) ON DELETE RESTRICT,
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE RESTRICT,
  storage_path text NOT NULL UNIQUE,
  checksum_sha256 text NOT NULL CHECK (checksum_sha256 ~ '^[0-9a-f]{64}$'),
  file_size_bytes bigint NOT NULL CHECK (file_size_bytes > 0),
  format text NOT NULL CHECK (format IN ('zip', 'jsonl', 'csv')),
  created_by_auth_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS public.school_export_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE RESTRICT,
  request_id uuid NOT NULL REFERENCES public.school_export_requests(id) ON DELETE RESTRICT,
  actor_auth_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  event_key text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  occurred_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS school_subscriptions_status_idx
  ON public.school_subscriptions (status, current_period_end);
CREATE INDEX IF NOT EXISTS subscription_invoices_school_status_idx
  ON public.subscription_invoices (school_id, status, due_at);
CREATE INDEX IF NOT EXISTS support_access_requests_school_status_idx
  ON public.support_access_requests (school_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS support_access_grants_active_idx
  ON public.support_access_grants (school_id, support_auth_user_id, expires_at)
  WHERE revoked_at IS NULL;
CREATE INDEX IF NOT EXISTS school_export_requests_school_status_idx
  ON public.school_export_requests (school_id, status, created_at DESC);

ALTER TABLE public.subscription_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_plan_modules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.module_dependencies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_access_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_access_grants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_access_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_export_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_export_artifacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_export_events ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.subscription_plans, public.subscription_plan_modules, public.module_dependencies,
  public.school_subscriptions, public.subscription_invoices, public.subscription_events,
  public.support_access_requests, public.support_access_grants, public.support_access_events,
  public.school_export_requests, public.school_export_artifacts, public.school_export_events
FROM anon, authenticated;

GRANT SELECT ON public.subscription_plans, public.subscription_plan_modules, public.module_dependencies
TO rendo_function_owner;
GRANT SELECT, INSERT, UPDATE ON public.school_subscriptions, public.subscription_invoices,
  public.support_access_requests, public.support_access_grants, public.school_export_requests,
  public.school_export_artifacts
TO rendo_function_owner;
GRANT SELECT, INSERT ON public.subscription_events, public.support_access_events, public.school_export_events
TO rendo_function_owner;

CREATE POLICY subscription_plans_function_owner_read
  ON public.subscription_plans FOR SELECT TO rendo_function_owner USING (true);
CREATE POLICY subscription_plan_modules_function_owner_read
  ON public.subscription_plan_modules FOR SELECT TO rendo_function_owner USING (true);
CREATE POLICY module_dependencies_function_owner_read
  ON public.module_dependencies FOR SELECT TO rendo_function_owner USING (true);

CREATE POLICY school_subscriptions_function_owner_scope
  ON public.school_subscriptions FOR ALL TO rendo_function_owner
  USING (app_private.is_active_member(school_id) OR app_private.is_platform_admin())
  WITH CHECK (app_private.is_active_member(school_id) OR app_private.is_platform_admin());
CREATE POLICY subscription_invoices_function_owner_scope
  ON public.subscription_invoices FOR ALL TO rendo_function_owner
  USING (app_private.is_active_member(school_id) OR app_private.is_platform_admin())
  WITH CHECK (app_private.is_active_member(school_id) OR app_private.is_platform_admin());
CREATE POLICY subscription_events_function_owner_scope
  ON public.subscription_events FOR SELECT TO rendo_function_owner
  USING (app_private.is_active_member(school_id) OR app_private.is_platform_admin());
CREATE POLICY subscription_events_function_owner_insert
  ON public.subscription_events FOR INSERT TO rendo_function_owner
  WITH CHECK (app_private.is_active_member(school_id) OR app_private.is_platform_admin());

CREATE POLICY support_access_requests_function_owner_scope
  ON public.support_access_requests FOR ALL TO rendo_function_owner
  USING (app_private.is_active_member(school_id) OR app_private.is_platform_admin())
  WITH CHECK (app_private.is_active_member(school_id) OR app_private.is_platform_admin());
CREATE POLICY support_access_grants_function_owner_scope
  ON public.support_access_grants FOR ALL TO rendo_function_owner
  USING (app_private.is_active_member(school_id) OR app_private.is_platform_admin())
  WITH CHECK (app_private.is_active_member(school_id) OR app_private.is_platform_admin());
CREATE POLICY support_access_events_function_owner_scope
  ON public.support_access_events FOR SELECT TO rendo_function_owner
  USING (app_private.is_active_member(school_id) OR app_private.is_platform_admin());
CREATE POLICY support_access_events_function_owner_insert
  ON public.support_access_events FOR INSERT TO rendo_function_owner
  WITH CHECK (app_private.is_active_member(school_id) OR app_private.is_platform_admin());

CREATE POLICY school_export_requests_function_owner_scope
  ON public.school_export_requests FOR ALL TO rendo_function_owner
  USING (app_private.is_active_member(school_id) OR app_private.is_platform_admin())
  WITH CHECK (app_private.is_active_member(school_id) OR app_private.is_platform_admin());
CREATE POLICY school_export_artifacts_function_owner_scope
  ON public.school_export_artifacts FOR ALL TO rendo_function_owner
  USING (app_private.is_active_member(school_id) OR app_private.is_platform_admin())
  WITH CHECK (app_private.is_active_member(school_id) OR app_private.is_platform_admin());
CREATE POLICY school_export_events_function_owner_scope
  ON public.school_export_events FOR SELECT TO rendo_function_owner
  USING (app_private.is_active_member(school_id) OR app_private.is_platform_admin());
CREATE POLICY school_export_events_function_owner_insert
  ON public.school_export_events FOR INSERT TO rendo_function_owner
  WITH CHECK (app_private.is_active_member(school_id) OR app_private.is_platform_admin());

INSERT INTO public.subscription_plans (
  plan_key, name, description, currency_code, amount_minor, billing_interval,
  trial_days, grace_days, read_only_days, is_active
)
VALUES
  ('trial', 'Trial', 'Core school modules during the configured evaluation period.', 'UGX', 0, 'monthly', 30, 14, 14, true),
  ('demo', 'Demo', 'Synthetic demonstration plan with all modules enabled for testing.', 'UGX', 0, 'annually', 0, 14, 14, true)
ON CONFLICT (plan_key) DO NOTHING;

INSERT INTO public.subscription_plan_modules (plan_id, module_key, enabled)
SELECT p.id, mc.module_key, true
FROM public.subscription_plans AS p
JOIN public.module_catalog AS mc ON p.plan_key = 'demo'
ON CONFLICT (plan_id, module_key) DO NOTHING;

INSERT INTO public.subscription_plan_modules (plan_id, module_key, enabled)
SELECT p.id, mc.module_key, true
FROM public.subscription_plans AS p
JOIN public.module_catalog AS mc ON p.plan_key = 'trial' AND mc.is_core = true
ON CONFLICT (plan_id, module_key) DO NOTHING;

GRANT CREATE ON SCHEMA app_private TO rendo_function_owner;

CREATE OR REPLACE FUNCTION app_private.is_platform_owner()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.platform_admins AS pa
    WHERE pa.auth_user_id = app_private.current_auth_uid()
      AND pa.status = 'active'
      AND pa.admin_role = 'platform_owner'
  )
$function$;
ALTER FUNCTION app_private.is_platform_owner() OWNER TO rendo_function_owner;

CREATE OR REPLACE FUNCTION app_private.is_platform_support()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.platform_admins AS pa
    WHERE pa.auth_user_id = app_private.current_auth_uid()
      AND pa.status = 'active'
      AND pa.admin_role IN ('support', 'platform_admin', 'platform_owner')
  )
$function$;
ALTER FUNCTION app_private.is_platform_support() OWNER TO rendo_function_owner;

CREATE OR REPLACE FUNCTION app_private.can_school_mutate(p_school_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.school_subscriptions AS sub
    JOIN public.subscription_plans AS plan ON plan.id = sub.plan_id
    WHERE sub.school_id = p_school_id
      AND plan.is_active = true
      AND (
        (sub.status = 'trial' AND sub.trial_ends_at IS NOT NULL AND now() <= sub.trial_ends_at)
        OR (sub.status = 'active' AND sub.current_period_end IS NOT NULL AND now() <= sub.current_period_end)
        OR (sub.status = 'past_due' AND sub.grace_ends_at IS NOT NULL AND now() <= sub.grace_ends_at)
        OR (sub.status = 'cancelled' AND sub.cancel_at_period_end = true
            AND sub.current_period_end IS NOT NULL AND now() <= sub.current_period_end)
      )
  )
$function$;
ALTER FUNCTION app_private.can_school_mutate(uuid) OWNER TO rendo_function_owner;

CREATE OR REPLACE FUNCTION app_private.has_module(p_school_id uuid, p_module_key text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT p_school_id IS NOT NULL
    AND p_module_key IS NOT NULL
    AND app_private.is_active_member(p_school_id)
    AND EXISTS (
      SELECT 1 FROM public.school_modules AS sm
      WHERE sm.school_id = p_school_id
        AND sm.module_key = p_module_key
        AND sm.enabled = true
    )
    AND EXISTS (
      SELECT 1
      FROM public.school_subscriptions AS sub
      JOIN public.subscription_plans AS plan ON plan.id = sub.plan_id
      JOIN public.subscription_plan_modules AS pm ON pm.plan_id = plan.id
      WHERE sub.school_id = p_school_id
        AND pm.module_key = p_module_key
        AND pm.enabled = true
        AND plan.is_active = true
        AND (
          (sub.status = 'trial' AND sub.trial_ends_at IS NOT NULL AND now() <= sub.trial_ends_at)
          OR (sub.status = 'active' AND sub.current_period_end IS NOT NULL AND now() <= sub.current_period_end)
          OR (sub.status = 'past_due' AND sub.grace_ends_at IS NOT NULL AND now() <= sub.grace_ends_at)
          OR (sub.status = 'read_only' AND sub.read_only_until IS NOT NULL AND now() <= sub.read_only_until)
          OR (sub.status = 'cancelled' AND sub.current_period_end IS NOT NULL AND now() <= sub.current_period_end)
        )
    )
$function$;
ALTER FUNCTION app_private.has_module(uuid, text) OWNER TO rendo_function_owner;

CREATE OR REPLACE FUNCTION app_private.create_trial_subscription_for_school()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_plan public.subscription_plans%ROWTYPE;
  v_trial_end timestamptz;
  v_grace_end timestamptz;
  v_read_only_until timestamptz;
BEGIN
  IF NEW.is_demo = true THEN
    RETURN NEW;
  END IF;

  SELECT * INTO v_plan FROM public.subscription_plans
  WHERE plan_key = 'trial' AND is_active = true;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'default trial subscription plan is unavailable';
  END IF;

  v_trial_end := now() + make_interval(days => v_plan.trial_days);
  v_grace_end := v_trial_end + make_interval(days => v_plan.grace_days);
  v_read_only_until := v_grace_end + make_interval(days => v_plan.read_only_days);

  INSERT INTO public.school_subscriptions (
    school_id, plan_id, status, started_at, trial_ends_at,
    current_period_start, current_period_end, grace_ends_at, read_only_until
  ) VALUES (
    NEW.id, v_plan.id, 'trial', now(), v_trial_end,
    now(), v_trial_end, v_grace_end, v_read_only_until
  );

  INSERT INTO public.subscription_events (
    school_id, subscription_id, event_key, previous_status, new_status, reason
  )
  SELECT NEW.id, sub.id, 'subscription.trial_started', NULL, 'trial',
         'Default trial created during school registration'
  FROM public.school_subscriptions AS sub
  WHERE sub.school_id = NEW.id;

  RETURN NEW;
END
$function$;
ALTER FUNCTION app_private.create_trial_subscription_for_school() OWNER TO rendo_function_owner;

DROP TRIGGER IF EXISTS create_trial_subscription_for_school ON public.schools;
CREATE TRIGGER create_trial_subscription_for_school
AFTER INSERT ON public.schools
FOR EACH ROW EXECUTE FUNCTION app_private.create_trial_subscription_for_school();

CREATE OR REPLACE FUNCTION app_private.set_school_module(
  p_school_id uuid,
  p_module_key text,
  p_enabled boolean
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_module public.module_catalog%ROWTYPE;
  v_subscription public.school_subscriptions%ROWTYPE;
  v_actor_id uuid;
BEGIN
  IF p_module_key IS NULL OR length(btrim(p_module_key)) = 0 OR p_enabled IS NULL THEN
    RAISE EXCEPTION 'invalid module update';
  END IF;

  v_actor_id := app_private.assert_actor_permission_and_mfa(p_school_id, 'modules.manage', true);

  SELECT * INTO v_module FROM public.module_catalog WHERE module_key = p_module_key;
  IF NOT FOUND THEN RAISE EXCEPTION 'module not found'; END IF;

  IF v_module.is_core = true AND p_enabled = false THEN
    RAISE EXCEPTION 'core modules cannot be disabled' USING ERRCODE = '23514';
  END IF;

  SELECT * INTO v_subscription
  FROM public.school_subscriptions
  WHERE school_id = p_school_id;

  IF p_enabled AND NOT EXISTS (
    SELECT 1 FROM public.subscription_plan_modules AS pm
    WHERE pm.plan_id = v_subscription.plan_id
      AND pm.module_key = p_module_key
      AND pm.enabled = true
  ) THEN
    RAISE EXCEPTION 'module is not included in the current plan' USING ERRCODE = '42501';
  END IF;

  IF p_enabled AND EXISTS (
    SELECT 1
    FROM public.module_dependencies AS dep
    WHERE dep.module_key = p_module_key
      AND NOT EXISTS (
        SELECT 1 FROM public.school_modules AS required_module
        WHERE required_module.school_id = p_school_id
          AND required_module.module_key = dep.depends_on_module_key
          AND required_module.enabled = true
      )
  ) THEN
    RAISE EXCEPTION 'required module dependency is disabled' USING ERRCODE = '23514';
  END IF;

  IF NOT p_enabled AND EXISTS (
    SELECT 1
    FROM public.module_dependencies AS dep
    JOIN public.school_modules AS dependent_module
      ON dependent_module.school_id = p_school_id
     AND dependent_module.module_key = dep.module_key
     AND dependent_module.enabled = true
    WHERE dep.depends_on_module_key = p_module_key
  ) THEN
    RAISE EXCEPTION 'another enabled module depends on this module' USING ERRCODE = '23514';
  END IF;

  UPDATE public.school_modules
  SET enabled = p_enabled,
      enabled_at = CASE WHEN p_enabled THEN now() ELSE enabled_at END,
      updated_at = now()
  WHERE school_id = p_school_id AND module_key = p_module_key;

  INSERT INTO public.audit_events (
    school_id, actor_user_id, actor_kind, action, resource_type, resource_id, outcome, metadata
  ) VALUES (
    p_school_id, v_actor_id, 'user', 'school_module.updated', 'school_module',
    p_module_key, 'success', jsonb_build_object('enabled', p_enabled)
  );

  INSERT INTO public.outbox_events (
    school_id, event_key, event_version, aggregate_type, aggregate_id, payload
  ) VALUES (
    p_school_id, 'school.module.updated', 1, 'school_module', p_module_key,
    jsonb_build_object('school_id', p_school_id, 'module_key', p_module_key, 'enabled', p_enabled)
  );
END
$function$;
ALTER FUNCTION app_private.set_school_module(uuid, text, boolean) OWNER TO rendo_function_owner;

CREATE OR REPLACE FUNCTION app_private.request_school_export(p_school_id uuid, p_reason text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_user_id uuid;
  v_request_id uuid;
BEGIN
  v_user_id := app_private.current_rendo_user_id();
  IF v_user_id IS NULL OR NOT app_private.is_active_member(p_school_id)
     OR NOT app_private.has_school_permission(p_school_id, 'exports.request')
     OR app_private.requested_school_id() IS DISTINCT FROM p_school_id THEN
    RAISE EXCEPTION 'school export request permission denied' USING ERRCODE = '42501';
  END IF;
  IF p_reason IS NULL OR length(btrim(p_reason)) NOT BETWEEN 10 AND 1000 THEN
    RAISE EXCEPTION 'export reason must be between 10 and 1,000 characters';
  END IF;

  INSERT INTO public.school_export_requests (school_id, requested_by_user_id, reason)
  VALUES (p_school_id, v_user_id, btrim(p_reason))
  RETURNING id INTO v_request_id;

  INSERT INTO public.school_export_events (school_id, request_id, actor_auth_user_id, event_key)
  VALUES (p_school_id, v_request_id, app_private.current_auth_uid(), 'export.requested');

  INSERT INTO public.audit_events (
    school_id, actor_user_id, actor_kind, action, resource_type, resource_id, outcome
  ) VALUES (
    p_school_id, v_user_id, 'user', 'school_export.requested', 'school_export_request',
    v_request_id::text, 'success'
  );

  RETURN v_request_id;
END
$function$;
ALTER FUNCTION app_private.request_school_export(uuid, text) OWNER TO rendo_function_owner;

CREATE OR REPLACE FUNCTION app_private.approve_school_export(p_request_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_request public.school_export_requests%ROWTYPE;
BEGIN
  IF NOT app_private.is_platform_owner() OR NOT app_private.requires_aal2() THEN
    RAISE EXCEPTION 'platform owner AAL2 session required' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_request
  FROM public.school_export_requests
  WHERE id = p_request_id AND status = 'pending'
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'export request unavailable'; END IF;

  UPDATE public.school_export_requests
  SET status = 'approved',
      reviewed_by_auth_user_id = app_private.current_auth_uid(),
      reviewed_at = now(),
      updated_at = now()
  WHERE id = p_request_id;

  INSERT INTO public.school_export_events (school_id, request_id, actor_auth_user_id, event_key)
  VALUES (v_request.school_id, p_request_id, app_private.current_auth_uid(), 'export.approved');

  INSERT INTO public.platform_audit_events (
    actor_auth_user_id, action, resource_type, resource_id, outcome, metadata
  ) VALUES (
    app_private.current_auth_uid(), 'school_export.approved', 'school_export_request',
    p_request_id::text, 'success', jsonb_build_object('school_id', v_request.school_id)
  );

  RETURN p_request_id;
END
$function$;
ALTER FUNCTION app_private.approve_school_export(uuid) OWNER TO rendo_function_owner;

CREATE OR REPLACE FUNCTION app_private.deny_school_export(p_request_id uuid, p_reason text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_request public.school_export_requests%ROWTYPE;
BEGIN
  IF NOT app_private.is_platform_owner() OR NOT app_private.requires_aal2() THEN
    RAISE EXCEPTION 'platform owner AAL2 session required' USING ERRCODE = '42501';
  END IF;
  IF p_reason IS NULL OR length(btrim(p_reason)) NOT BETWEEN 10 AND 1000 THEN
    RAISE EXCEPTION 'denial reason must be between 10 and 1,000 characters';
  END IF;
  SELECT * INTO v_request
  FROM public.school_export_requests
  WHERE id = p_request_id AND status = 'pending'
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'export request unavailable'; END IF;

  UPDATE public.school_export_requests
  SET status = 'denied',
      reviewed_by_auth_user_id = app_private.current_auth_uid(),
      reviewed_at = now(),
      rejection_reason = btrim(p_reason),
      updated_at = now()
  WHERE id = p_request_id;

  INSERT INTO public.school_export_events (school_id, request_id, actor_auth_user_id, event_key, metadata)
  VALUES (v_request.school_id, p_request_id, app_private.current_auth_uid(), 'export.denied',
          jsonb_build_object('reason', btrim(p_reason)));

  INSERT INTO public.platform_audit_events (
    actor_auth_user_id, action, resource_type, resource_id, outcome, metadata
  ) VALUES (
    app_private.current_auth_uid(), 'school_export.denied', 'school_export_request',
    p_request_id::text, 'success', jsonb_build_object('school_id', v_request.school_id)
  );

  RETURN p_request_id;
END
$function$;
ALTER FUNCTION app_private.deny_school_export(uuid, text) OWNER TO rendo_function_owner;

CREATE OR REPLACE FUNCTION app_private.record_school_export_artifact(
  p_request_id uuid,
  p_storage_path text,
  p_checksum_sha256 text,
  p_file_size_bytes bigint,
  p_format text,
  p_expires_at timestamptz
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_request public.school_export_requests%ROWTYPE;
  v_artifact_id uuid;
BEGIN
  IF NOT app_private.is_platform_owner() OR NOT app_private.requires_aal2() THEN
    RAISE EXCEPTION 'platform owner AAL2 session required' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_request
  FROM public.school_export_requests
  WHERE id = p_request_id AND status = 'approved'
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'approved export request unavailable'; END IF;
  IF p_storage_path IS NULL OR p_storage_path !~ ('^school-exports/' || v_request.school_id::text || '/') THEN
    RAISE EXCEPTION 'export artifact path is outside the approved school prefix';
  END IF;
  IF p_checksum_sha256 IS NULL OR p_checksum_sha256 !~ '^[0-9a-f]{64}$'
     OR p_file_size_bytes IS NULL OR p_file_size_bytes <= 0
     OR p_expires_at IS NULL OR p_expires_at <= now() THEN
    RAISE EXCEPTION 'invalid export artifact metadata';
  END IF;

  INSERT INTO public.school_export_artifacts (
    request_id, school_id, storage_path, checksum_sha256, file_size_bytes,
    format, created_by_auth_user_id, expires_at
  ) VALUES (
    p_request_id, v_request.school_id, p_storage_path, p_checksum_sha256,
    p_file_size_bytes, p_format, app_private.current_auth_uid(), p_expires_at
  ) RETURNING id INTO v_artifact_id;

  UPDATE public.school_export_requests
  SET status = 'ready', updated_at = now()
  WHERE id = p_request_id;

  INSERT INTO public.school_export_events (school_id, request_id, actor_auth_user_id, event_key, metadata)
  VALUES (v_request.school_id, p_request_id, app_private.current_auth_uid(), 'export.artifact_ready',
          jsonb_build_object('artifact_id', v_artifact_id, 'checksum_sha256', p_checksum_sha256));

  RETURN v_artifact_id;
END
$function$;
ALTER FUNCTION app_private.record_school_export_artifact(uuid, text, text, bigint, text, timestamptz)
  OWNER TO rendo_function_owner;

CREATE OR REPLACE FUNCTION app_private.release_school_export(p_request_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_request public.school_export_requests%ROWTYPE;
  v_artifact_id uuid;
BEGIN
  IF NOT app_private.is_platform_owner() OR NOT app_private.requires_aal2() THEN
    RAISE EXCEPTION 'platform owner AAL2 session required' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_request
  FROM public.school_export_requests
  WHERE id = p_request_id AND status = 'ready'
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'ready export request unavailable'; END IF;

  SELECT id INTO v_artifact_id
  FROM public.school_export_artifacts
  WHERE request_id = p_request_id AND expires_at > now();
  IF v_artifact_id IS NULL THEN RAISE EXCEPTION 'export artifact is unavailable'; END IF;

  UPDATE public.school_export_requests
  SET status = 'released',
      released_by_auth_user_id = app_private.current_auth_uid(),
      released_at = now(),
      updated_at = now()
  WHERE id = p_request_id;

  INSERT INTO public.school_export_events (school_id, request_id, actor_auth_user_id, event_key, metadata)
  VALUES (v_request.school_id, p_request_id, app_private.current_auth_uid(), 'export.released',
          jsonb_build_object('artifact_id', v_artifact_id));

  INSERT INTO public.platform_audit_events (
    actor_auth_user_id, action, resource_type, resource_id, outcome, metadata
  ) VALUES (
    app_private.current_auth_uid(), 'school_export.released', 'school_export_request',
    p_request_id::text, 'success', jsonb_build_object('school_id', v_request.school_id)
  );

  RETURN v_artifact_id;
END
$function$;
ALTER FUNCTION app_private.release_school_export(uuid) OWNER TO rendo_function_owner;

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
  IF NOT app_private.is_platform_support() THEN
    RAISE EXCEPTION 'platform support role required' USING ERRCODE = '42501';
  END IF;
  IF p_reason IS NULL OR length(btrim(p_reason)) NOT BETWEEN 10 AND 1000
     OR p_duration_minutes NOT BETWEEN 15 AND 240
     OR p_scope IS NULL OR cardinality(p_scope) < 1 OR cardinality(p_scope) > 10
     OR NOT (p_scope <@ ARRAY[
       'school.read', 'students.read', 'academics.read', 'attendance.read',
       'finance.read', 'reports.read', 'audit.read'
     ]::text[]) THEN
    RAISE EXCEPTION 'invalid support access request';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.schools WHERE id = p_school_id AND status = 'active') THEN
    RAISE EXCEPTION 'school not found';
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
  v_user_id := app_private.current_rendo_user_id();
  IF v_user_id IS NULL OR NOT app_private.requires_aal2()
     OR NOT app_private.has_school_permission(
       (SELECT school_id FROM public.support_access_requests WHERE id = p_request_id),
       'support.access.approve'
     )
     OR NOT EXISTS (
       SELECT 1
       FROM public.school_memberships AS m
       JOIN public.membership_roles AS mr ON mr.membership_id = m.id AND mr.school_id = m.school_id
       JOIN public.roles AS r ON r.id = mr.role_id AND r.school_id = mr.school_id
       WHERE m.school_id = (SELECT school_id FROM public.support_access_requests WHERE id = p_request_id)
         AND m.user_id = v_user_id AND m.status = 'active' AND r.role_key = 'owner'
     ) THEN
    RAISE EXCEPTION 'school owner AAL2 approval required' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_request
  FROM public.support_access_requests
  WHERE id = p_request_id AND status = 'pending'
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'support access request unavailable'; END IF;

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

CREATE OR REPLACE FUNCTION app_private.revoke_support_access(p_grant_id uuid, p_reason text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_grant public.support_access_grants%ROWTYPE;
  v_user_id uuid;
BEGIN
  SELECT * INTO v_grant FROM public.support_access_grants
  WHERE id = p_grant_id AND revoked_at IS NULL
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'active support grant unavailable'; END IF;

  v_user_id := app_private.current_rendo_user_id();
  IF v_user_id IS NULL OR NOT app_private.requires_aal2()
     OR NOT app_private.has_school_permission(v_grant.school_id, 'support.access.approve')
     OR NOT EXISTS (
       SELECT 1 FROM public.school_memberships AS m
       JOIN public.membership_roles AS mr ON mr.membership_id = m.id AND mr.school_id = m.school_id
       JOIN public.roles AS r ON r.id = mr.role_id AND r.school_id = mr.school_id
       WHERE m.school_id = v_grant.school_id AND m.user_id = v_user_id
         AND m.status = 'active' AND r.role_key = 'owner'
     ) THEN
    RAISE EXCEPTION 'school owner AAL2 approval required' USING ERRCODE = '42501';
  END IF;
  IF p_reason IS NULL OR length(btrim(p_reason)) NOT BETWEEN 5 AND 500 THEN
    RAISE EXCEPTION 'revocation reason is required';
  END IF;

  UPDATE public.support_access_grants SET revoked_at = now() WHERE id = p_grant_id;
  UPDATE public.support_access_requests SET status = 'revoked', updated_at = now()
  WHERE id = v_grant.request_id;

  INSERT INTO public.support_access_events (
    school_id, request_id, grant_id, actor_auth_user_id, event_key, metadata
  ) VALUES (
    v_grant.school_id, v_grant.request_id, p_grant_id, app_private.current_auth_uid(),
    'support_access.revoked', jsonb_build_object('reason', btrim(p_reason))
  );

  INSERT INTO public.audit_events (
    school_id, actor_user_id, actor_kind, action, resource_type, resource_id, outcome, metadata
  ) VALUES (
    v_grant.school_id, v_user_id, 'user', 'support_access.revoked',
    'support_access_grant', p_grant_id::text, 'success', jsonb_build_object('reason', btrim(p_reason))
  );
END
$function$;
ALTER FUNCTION app_private.revoke_support_access(uuid, text) OWNER TO rendo_function_owner;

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

CREATE OR REPLACE FUNCTION app_private.record_support_access_read(
  p_school_id uuid,
  p_permission_key text,
  p_resource_type text,
  p_resource_id text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_grant public.support_access_grants%ROWTYPE;
  v_event_id uuid;
BEGIN
  IF NOT app_private.is_active_support_access(p_school_id, p_permission_key) THEN
    RAISE EXCEPTION 'active school-approved support grant required' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_grant
  FROM public.support_access_grants AS g
  WHERE g.school_id = p_school_id
    AND g.support_auth_user_id = app_private.current_auth_uid()
    AND g.revoked_at IS NULL
    AND now() >= g.starts_at AND now() < g.expires_at
    AND p_permission_key = ANY(g.scope)
  ORDER BY g.created_at DESC
  LIMIT 1;

  INSERT INTO public.support_access_events (
    school_id, request_id, grant_id, actor_auth_user_id, event_key, resource_type, resource_id
  ) VALUES (
    p_school_id, v_grant.request_id, v_grant.id, app_private.current_auth_uid(),
    'support_access.read', p_resource_type, p_resource_id
  ) RETURNING id INTO v_event_id;

  INSERT INTO public.platform_audit_events (
    actor_auth_user_id, action, resource_type, resource_id, outcome, metadata
  ) VALUES (
    app_private.current_auth_uid(), 'support_access.read', p_resource_type,
    p_resource_id, 'success', jsonb_build_object('school_id', p_school_id, 'grant_id', v_grant.id)
  );

  RETURN v_event_id;
END
$function$;
ALTER FUNCTION app_private.record_support_access_read(uuid, text, text, text)
  OWNER TO rendo_function_owner;

CREATE OR REPLACE FUNCTION app_private.is_platform_owner()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.platform_admins AS pa
    WHERE pa.auth_user_id = app_private.current_auth_uid()
      AND pa.status = 'active'
      AND pa.admin_role = 'platform_owner'
  )
$function$;
ALTER FUNCTION app_private.is_platform_owner() OWNER TO rendo_function_owner;

CREATE OR REPLACE FUNCTION app_private.can_school_mutate(p_school_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.school_subscriptions AS sub
    JOIN public.subscription_plans AS plan ON plan.id = sub.plan_id
    WHERE sub.school_id = p_school_id
      AND plan.is_active = true
      AND (
        (sub.status = 'trial' AND sub.trial_ends_at IS NOT NULL AND now() <= sub.trial_ends_at)
        OR (sub.status = 'active' AND sub.current_period_end IS NOT NULL AND now() <= sub.current_period_end)
        OR (sub.status = 'past_due' AND sub.grace_ends_at IS NOT NULL AND now() <= sub.grace_ends_at)
        OR (sub.status = 'cancelled' AND sub.cancel_at_period_end = true
            AND sub.current_period_end IS NOT NULL AND now() <= sub.current_period_end)
      )
  )
$function$;
ALTER FUNCTION app_private.can_school_mutate(uuid) OWNER TO rendo_function_owner;

CREATE OR REPLACE FUNCTION app_private.has_module(p_school_id uuid, p_module_key text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT p_school_id IS NOT NULL
    AND p_module_key IS NOT NULL
    AND app_private.is_active_member(p_school_id)
    AND EXISTS (
      SELECT 1 FROM public.school_modules AS sm
      WHERE sm.school_id = p_school_id
        AND sm.module_key = p_module_key
        AND sm.enabled = true
    )
    AND EXISTS (
      SELECT 1
      FROM public.school_subscriptions AS sub
      JOIN public.subscription_plans AS plan ON plan.id = sub.plan_id
      JOIN public.subscription_plan_modules AS pm ON pm.plan_id = plan.id
      WHERE sub.school_id = p_school_id
        AND pm.module_key = p_module_key
        AND pm.enabled = true
        AND plan.is_active = true
        AND (
          (sub.status = 'trial' AND sub.trial_ends_at IS NOT NULL AND now() <= sub.trial_ends_at)
          OR (sub.status = 'active' AND sub.current_period_end IS NOT NULL AND now() <= sub.current_period_end)
          OR (sub.status = 'past_due' AND sub.grace_ends_at IS NOT NULL AND now() <= sub.grace_ends_at)
          OR (sub.status = 'read_only' AND sub.read_only_until IS NOT NULL AND now() <= sub.read_only_until)
          OR (sub.status = 'cancelled' AND sub.current_period_end IS NOT NULL AND now() <= sub.current_period_end)
        )
    )
$function$;
ALTER FUNCTION app_private.has_module(uuid, text) OWNER TO rendo_function_owner;

CREATE OR REPLACE FUNCTION app_private.create_trial_subscription_for_school()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_plan public.subscription_plans%ROWTYPE;
  v_trial_end timestamptz;
  v_grace_end timestamptz;
  v_read_only_until timestamptz;
BEGIN
  IF NEW.is_demo = true THEN
    RETURN NEW;
  END IF;

  SELECT * INTO v_plan FROM public.subscription_plans
  WHERE plan_key = 'trial' AND is_active = true;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'default trial subscription plan is unavailable';
  END IF;

  v_trial_end := now() + make_interval(days => v_plan.trial_days);
  v_grace_end := v_trial_end + make_interval(days => v_plan.grace_days);
  v_read_only_until := v_grace_end + make_interval(days => v_plan.read_only_days);

  INSERT INTO public.school_subscriptions (
    school_id, plan_id, status, started_at, trial_ends_at,
    current_period_start, current_period_end, grace_ends_at, read_only_until
  ) VALUES (
    NEW.id, v_plan.id, 'trial', now(), v_trial_end,
    now(), v_trial_end, v_grace_end, v_read_only_until
  );

  INSERT INTO public.subscription_events (
    school_id, subscription_id, event_key, previous_status, new_status, reason
  )
  SELECT NEW.id, sub.id, 'subscription.trial_started', NULL, 'trial',
         'Default trial created during school registration'
  FROM public.school_subscriptions AS sub
  WHERE sub.school_id = NEW.id;

  RETURN NEW;
END
$function$;
ALTER FUNCTION app_private.create_trial_subscription_for_school() OWNER TO rendo_function_owner;

DROP TRIGGER IF EXISTS create_trial_subscription_for_school ON public.schools;
CREATE TRIGGER create_trial_subscription_for_school
AFTER INSERT ON public.schools
FOR EACH ROW EXECUTE FUNCTION app_private.create_trial_subscription_for_school();

CREATE OR REPLACE FUNCTION app_private.set_school_module(
  p_school_id uuid,
  p_module_key text,
  p_enabled boolean
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_module public.module_catalog%ROWTYPE;
  v_subscription public.school_subscriptions%ROWTYPE;
  v_actor_id uuid;
BEGIN
  IF p_module_key IS NULL OR length(btrim(p_module_key)) = 0 OR p_enabled IS NULL THEN
    RAISE EXCEPTION 'invalid module update';
  END IF;

  v_actor_id := app_private.assert_actor_permission_and_mfa(p_school_id, 'modules.manage', true);

  SELECT * INTO v_module FROM public.module_catalog WHERE module_key = p_module_key;
  IF NOT FOUND THEN RAISE EXCEPTION 'module not found'; END IF;

  IF v_module.is_core = true AND p_enabled = false THEN
    RAISE EXCEPTION 'core modules cannot be disabled' USING ERRCODE = '23514';
  END IF;

  SELECT * INTO v_subscription
  FROM public.school_subscriptions
  WHERE school_id = p_school_id;

  IF p_enabled AND NOT EXISTS (
    SELECT 1 FROM public.subscription_plan_modules AS pm
    WHERE pm.plan_id = v_subscription.plan_id
      AND pm.module_key = p_module_key
      AND pm.enabled = true
  ) THEN
    RAISE EXCEPTION 'module is not included in the current plan' USING ERRCODE = '42501';
  END IF;

  IF p_enabled AND EXISTS (
    SELECT 1
    FROM public.module_dependencies AS dep
    WHERE dep.module_key = p_module_key
      AND NOT EXISTS (
        SELECT 1 FROM public.school_modules AS required_module
        WHERE required_module.school_id = p_school_id
          AND required_module.module_key = dep.depends_on_module_key
          AND required_module.enabled = true
      )
  ) THEN
    RAISE EXCEPTION 'required module dependency is disabled' USING ERRCODE = '23514';
  END IF;

  IF NOT p_enabled AND EXISTS (
    SELECT 1
    FROM public.module_dependencies AS dep
    JOIN public.school_modules AS dependent_module
      ON dependent_module.school_id = p_school_id
     AND dependent_module.module_key = dep.module_key
     AND dependent_module.enabled = true
    WHERE dep.depends_on_module_key = p_module_key
  ) THEN
    RAISE EXCEPTION 'another enabled module depends on this module' USING ERRCODE = '23514';
  END IF;

  UPDATE public.school_modules
  SET enabled = p_enabled,
      enabled_at = CASE WHEN p_enabled THEN now() ELSE enabled_at END,
      updated_at = now()
  WHERE school_id = p_school_id AND module_key = p_module_key;

  INSERT INTO public.audit_events (
    school_id, actor_user_id, actor_kind, action, resource_type, resource_id, outcome, metadata
  ) VALUES (
    p_school_id, v_actor_id, 'user', 'school_module.updated', 'school_module',
    p_module_key, 'success', jsonb_build_object('enabled', p_enabled)
  );

  INSERT INTO public.outbox_events (
    school_id, event_key, event_version, aggregate_type, aggregate_id, payload
  ) VALUES (
    p_school_id, 'school.module.updated', 1, 'school_module', p_module_key,
    jsonb_build_object('school_id', p_school_id, 'module_key', p_module_key, 'enabled', p_enabled)
  );
END
$function$;
ALTER FUNCTION app_private.set_school_module(uuid, text, boolean) OWNER TO rendo_function_owner;

CREATE OR REPLACE FUNCTION app_private.request_school_export(p_school_id uuid, p_reason text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_user_id uuid;
  v_request_id uuid;
BEGIN
  v_user_id := app_private.current_rendo_user_id();
  IF v_user_id IS NULL OR NOT app_private.is_active_member(p_school_id)
     OR NOT app_private.has_school_permission(p_school_id, 'exports.request')
     OR app_private.requested_school_id() IS DISTINCT FROM p_school_id THEN
    RAISE EXCEPTION 'school export request permission denied' USING ERRCODE = '42501';
  END IF;
  IF p_reason IS NULL OR length(btrim(p_reason)) NOT BETWEEN 10 AND 1000 THEN
    RAISE EXCEPTION 'export reason must be between 10 and 1,000 characters';
  END IF;

  INSERT INTO public.school_export_requests (school_id, requested_by_user_id, reason)
  VALUES (p_school_id, v_user_id, btrim(p_reason))
  RETURNING id INTO v_request_id;

  INSERT INTO public.school_export_events (school_id, request_id, actor_auth_user_id, event_key)
  VALUES (p_school_id, v_request_id, app_private.current_auth_uid(), 'export.requested');

  INSERT INTO public.audit_events (
    school_id, actor_user_id, actor_kind, action, resource_type, resource_id, outcome
  ) VALUES (
    p_school_id, v_user_id, 'user', 'school_export.requested', 'school_export_request',
    v_request_id::text, 'success'
  );

  RETURN v_request_id;
END
$function$;
ALTER FUNCTION app_private.request_school_export(uuid, text) OWNER TO rendo_function_owner;

CREATE OR REPLACE FUNCTION app_private.approve_school_export(p_request_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_request public.school_export_requests%ROWTYPE;
BEGIN
  IF NOT app_private.is_platform_owner() OR NOT app_private.requires_aal2() THEN
    RAISE EXCEPTION 'platform owner AAL2 session required' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_request
  FROM public.school_export_requests
  WHERE id = p_request_id AND status = 'pending'
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'export request unavailable'; END IF;

  UPDATE public.school_export_requests
  SET status = 'approved',
      reviewed_by_auth_user_id = app_private.current_auth_uid(),
      reviewed_at = now(),
      updated_at = now()
  WHERE id = p_request_id;

  INSERT INTO public.school_export_events (school_id, request_id, actor_auth_user_id, event_key)
  VALUES (v_request.school_id, p_request_id, app_private.current_auth_uid(), 'export.approved');

  INSERT INTO public.platform_audit_events (
    actor_auth_user_id, action, resource_type, resource_id, outcome, metadata
  ) VALUES (
    app_private.current_auth_uid(), 'school_export.approved', 'school_export_request',
    p_request_id::text, 'success', jsonb_build_object('school_id', v_request.school_id)
  );

  RETURN p_request_id;
END
$function$;
ALTER FUNCTION app_private.approve_school_export(uuid) OWNER TO rendo_function_owner;

CREATE OR REPLACE FUNCTION app_private.deny_school_export(p_request_id uuid, p_reason text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_request public.school_export_requests%ROWTYPE;
BEGIN
  IF NOT app_private.is_platform_owner() OR NOT app_private.requires_aal2() THEN
    RAISE EXCEPTION 'platform owner AAL2 session required' USING ERRCODE = '42501';
  END IF;
  IF p_reason IS NULL OR length(btrim(p_reason)) NOT BETWEEN 10 AND 1000 THEN
    RAISE EXCEPTION 'denial reason must be between 10 and 1,000 characters';
  END IF;
  SELECT * INTO v_request
  FROM public.school_export_requests
  WHERE id = p_request_id AND status = 'pending'
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'export request unavailable'; END IF;

  UPDATE public.school_export_requests
  SET status = 'denied',
      reviewed_by_auth_user_id = app_private.current_auth_uid(),
      reviewed_at = now(),
      rejection_reason = btrim(p_reason),
      updated_at = now()
  WHERE id = p_request_id;

  INSERT INTO public.school_export_events (school_id, request_id, actor_auth_user_id, event_key, metadata)
  VALUES (v_request.school_id, p_request_id, app_private.current_auth_uid(), 'export.denied',
          jsonb_build_object('reason', btrim(p_reason)));

  INSERT INTO public.platform_audit_events (
    actor_auth_user_id, action, resource_type, resource_id, outcome, metadata
  ) VALUES (
    app_private.current_auth_uid(), 'school_export.denied', 'school_export_request',
    p_request_id::text, 'success', jsonb_build_object('school_id', v_request.school_id)
  );

  RETURN p_request_id;
END
$function$;
ALTER FUNCTION app_private.deny_school_export(uuid, text) OWNER TO rendo_function_owner;

CREATE OR REPLACE FUNCTION app_private.record_school_export_artifact(
  p_request_id uuid,
  p_storage_path text,
  p_checksum_sha256 text,
  p_file_size_bytes bigint,
  p_format text,
  p_expires_at timestamptz
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_request public.school_export_requests%ROWTYPE;
  v_artifact_id uuid;
BEGIN
  IF NOT app_private.is_platform_owner() OR NOT app_private.requires_aal2() THEN
    RAISE EXCEPTION 'platform owner AAL2 session required' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_request
  FROM public.school_export_requests
  WHERE id = p_request_id AND status = 'approved'
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'approved export request unavailable'; END IF;
  IF p_storage_path IS NULL OR p_storage_path !~ ('^school-exports/' || v_request.school_id::text || '/') THEN
    RAISE EXCEPTION 'export artifact path is outside the approved school prefix';
  END IF;
  IF p_checksum_sha256 IS NULL OR p_checksum_sha256 !~ '^[0-9a-f]{64}$'
     OR p_file_size_bytes IS NULL OR p_file_size_bytes <= 0
     OR p_expires_at IS NULL OR p_expires_at <= now() THEN
    RAISE EXCEPTION 'invalid export artifact metadata';
  END IF;

  INSERT INTO public.school_export_artifacts (
    request_id, school_id, storage_path, checksum_sha256, file_size_bytes,
    format, created_by_auth_user_id, expires_at
  ) VALUES (
    p_request_id, v_request.school_id, p_storage_path, p_checksum_sha256,
    p_file_size_bytes, p_format, app_private.current_auth_uid(), p_expires_at
  ) RETURNING id INTO v_artifact_id;

  UPDATE public.school_export_requests
  SET status = 'ready', updated_at = now()
  WHERE id = p_request_id;

  INSERT INTO public.school_export_events (school_id, request_id, actor_auth_user_id, event_key, metadata)
  VALUES (v_request.school_id, p_request_id, app_private.current_auth_uid(), 'export.artifact_ready',
          jsonb_build_object('artifact_id', v_artifact_id, 'checksum_sha256', p_checksum_sha256));

  RETURN v_artifact_id;
END
$function$;
ALTER FUNCTION app_private.record_school_export_artifact(uuid, text, text, bigint, text, timestamptz)
  OWNER TO rendo_function_owner;

CREATE OR REPLACE FUNCTION app_private.release_school_export(p_request_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_request public.school_export_requests%ROWTYPE;
  v_artifact_id uuid;
BEGIN
  IF NOT app_private.is_platform_owner() OR NOT app_private.requires_aal2() THEN
    RAISE EXCEPTION 'platform owner AAL2 session required' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_request
  FROM public.school_export_requests
  WHERE id = p_request_id AND status = 'ready'
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'ready export request unavailable'; END IF;

  SELECT id INTO v_artifact_id
  FROM public.school_export_artifacts
  WHERE request_id = p_request_id AND expires_at > now();
  IF v_artifact_id IS NULL THEN RAISE EXCEPTION 'export artifact is unavailable'; END IF;

  UPDATE public.school_export_requests
  SET status = 'released',
      released_by_auth_user_id = app_private.current_auth_uid(),
      released_at = now(),
      updated_at = now()
  WHERE id = p_request_id;

  INSERT INTO public.school_export_events (school_id, request_id, actor_auth_user_id, event_key, metadata)
  VALUES (v_request.school_id, p_request_id, app_private.current_auth_uid(), 'export.released',
          jsonb_build_object('artifact_id', v_artifact_id));

  INSERT INTO public.platform_audit_events (
    actor_auth_user_id, action, resource_type, resource_id, outcome, metadata
  ) VALUES (
    app_private.current_auth_uid(), 'school_export.released', 'school_export_request',
    p_request_id::text, 'success', jsonb_build_object('school_id', v_request.school_id)
  );

  RETURN v_artifact_id;
END
$function$;
ALTER FUNCTION app_private.release_school_export(uuid) OWNER TO rendo_function_owner;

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
  IF NOT app_private.is_platform_support() THEN
    RAISE EXCEPTION 'platform support role required' USING ERRCODE = '42501';
  END IF;
  IF p_reason IS NULL OR length(btrim(p_reason)) NOT BETWEEN 10 AND 1000
     OR p_duration_minutes NOT BETWEEN 15 AND 240
     OR p_scope IS NULL OR cardinality(p_scope) < 1 OR cardinality(p_scope) > 10
     OR NOT (p_scope <@ ARRAY[
       'school.read', 'students.read', 'academics.read', 'attendance.read',
       'finance.read', 'reports.read', 'audit.read'
     ]::text[]) THEN
    RAISE EXCEPTION 'invalid support access request';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.schools WHERE id = p_school_id AND status = 'active') THEN
    RAISE EXCEPTION 'school not found';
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
  v_user_id := app_private.current_rendo_user_id();
  IF v_user_id IS NULL OR NOT app_private.requires_aal2()
     OR NOT app_private.has_school_permission(
       (SELECT school_id FROM public.support_access_requests WHERE id = p_request_id),
       'support.access.approve'
     )
     OR NOT EXISTS (
       SELECT 1
       FROM public.school_memberships AS m
       JOIN public.membership_roles AS mr ON mr.membership_id = m.id AND mr.school_id = m.school_id
       JOIN public.roles AS r ON r.id = mr.role_id AND r.school_id = mr.school_id
       WHERE m.school_id = (SELECT school_id FROM public.support_access_requests WHERE id = p_request_id)
         AND m.user_id = v_user_id AND m.status = 'active' AND r.role_key = 'owner'
     ) THEN
    RAISE EXCEPTION 'school owner AAL2 approval required' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_request
  FROM public.support_access_requests
  WHERE id = p_request_id AND status = 'pending'
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'support access request unavailable'; END IF;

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

CREATE OR REPLACE FUNCTION app_private.revoke_support_access(p_grant_id uuid, p_reason text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_grant public.support_access_grants%ROWTYPE;
  v_user_id uuid;
BEGIN
  SELECT * INTO v_grant FROM public.support_access_grants
  WHERE id = p_grant_id AND revoked_at IS NULL
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'active support grant unavailable'; END IF;

  v_user_id := app_private.current_rendo_user_id();
  IF v_user_id IS NULL OR NOT app_private.requires_aal2()
     OR NOT app_private.has_school_permission(v_grant.school_id, 'support.access.approve')
     OR NOT EXISTS (
       SELECT 1 FROM public.school_memberships AS m
       JOIN public.membership_roles AS mr ON mr.membership_id = m.id AND mr.school_id = m.school_id
       JOIN public.roles AS r ON r.id = mr.role_id AND r.school_id = mr.school_id
       WHERE m.school_id = v_grant.school_id AND m.user_id = v_user_id
         AND m.status = 'active' AND r.role_key = 'owner'
     ) THEN
    RAISE EXCEPTION 'school owner AAL2 approval required' USING ERRCODE = '42501';
  END IF;
  IF p_reason IS NULL OR length(btrim(p_reason)) NOT BETWEEN 5 AND 500 THEN
    RAISE EXCEPTION 'revocation reason is required';
  END IF;

  UPDATE public.support_access_grants SET revoked_at = now() WHERE id = p_grant_id;
  UPDATE public.support_access_requests SET status = 'revoked', updated_at = now()
  WHERE id = v_grant.request_id;

  INSERT INTO public.support_access_events (
    school_id, request_id, grant_id, actor_auth_user_id, event_key, metadata
  ) VALUES (
    v_grant.school_id, v_grant.request_id, p_grant_id, app_private.current_auth_uid(),
    'support_access.revoked', jsonb_build_object('reason', btrim(p_reason))
  );

  INSERT INTO public.audit_events (
    school_id, actor_user_id, actor_kind, action, resource_type, resource_id, outcome, metadata
  ) VALUES (
    v_grant.school_id, v_user_id, 'user', 'support_access.revoked',
    'support_access_grant', p_grant_id::text, 'success', jsonb_build_object('reason', btrim(p_reason))
  );
END
$function$;
ALTER FUNCTION app_private.revoke_support_access(uuid, text) OWNER TO rendo_function_owner;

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

CREATE OR REPLACE FUNCTION app_private.record_support_access_read(
  p_school_id uuid,
  p_permission_key text,
  p_resource_type text,
  p_resource_id text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_grant public.support_access_grants%ROWTYPE;
  v_event_id uuid;
BEGIN
  IF NOT app_private.is_active_support_access(p_school_id, p_permission_key) THEN
    RAISE EXCEPTION 'active school-approved support grant required' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_grant
  FROM public.support_access_grants AS g
  WHERE g.school_id = p_school_id
    AND g.support_auth_user_id = app_private.current_auth_uid()
    AND g.revoked_at IS NULL
    AND now() >= g.starts_at AND now() < g.expires_at
    AND p_permission_key = ANY(g.scope)
  ORDER BY g.created_at DESC
  LIMIT 1;

  INSERT INTO public.support_access_events (
    school_id, request_id, grant_id, actor_auth_user_id, event_key, resource_type, resource_id
  ) VALUES (
    p_school_id, v_grant.request_id, v_grant.id, app_private.current_auth_uid(),
    'support_access.read', p_resource_type, p_resource_id
  ) RETURNING id INTO v_event_id;

  INSERT INTO public.platform_audit_events (
    actor_auth_user_id, action, resource_type, resource_id, outcome, metadata
  ) VALUES (
    app_private.current_auth_uid(), 'support_access.read', p_resource_type,
    p_resource_id, 'success', jsonb_build_object('school_id', p_school_id, 'grant_id', v_grant.id)
  );

  RETURN v_event_id;
END
$function$;
ALTER FUNCTION app_private.record_support_access_read(uuid, text, text, text)
  OWNER TO rendo_function_owner;

REVOKE CREATE ON SCHEMA app_private FROM rendo_function_owner;

REVOKE ALL ON FUNCTION app_private.is_platform_owner() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION app_private.is_platform_support() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION app_private.can_school_mutate(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION app_private.set_school_module(uuid, text, boolean) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION app_private.request_school_export(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION app_private.approve_school_export(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION app_private.deny_school_export(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION app_private.record_school_export_artifact(uuid, text, text, bigint, text, timestamptz) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION app_private.release_school_export(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION app_private.request_support_access(uuid, text, text[], smallint) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION app_private.approve_support_access(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION app_private.revoke_support_access(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION app_private.is_active_support_access(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION app_private.record_support_access_read(uuid, text, text, text) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION app_private.set_school_module(uuid, text, boolean) TO rendo_runtime;
GRANT EXECUTE ON FUNCTION app_private.request_school_export(uuid, text) TO rendo_runtime;
GRANT EXECUTE ON FUNCTION app_private.approve_school_export(uuid) TO rendo_runtime;
GRANT EXECUTE ON FUNCTION app_private.deny_school_export(uuid, text) TO rendo_runtime;
GRANT EXECUTE ON FUNCTION app_private.record_school_export_artifact(uuid, text, text, bigint, text, timestamptz) TO rendo_runtime;
GRANT EXECUTE ON FUNCTION app_private.release_school_export(uuid) TO rendo_runtime;
GRANT EXECUTE ON FUNCTION app_private.request_support_access(uuid, text, text[], smallint) TO rendo_runtime;
GRANT EXECUTE ON FUNCTION app_private.approve_support_access(uuid) TO rendo_runtime;
GRANT EXECUTE ON FUNCTION app_private.revoke_support_access(uuid, text) TO rendo_runtime;
GRANT EXECUTE ON FUNCTION app_private.record_support_access_read(uuid, text, text, text) TO rendo_runtime;

