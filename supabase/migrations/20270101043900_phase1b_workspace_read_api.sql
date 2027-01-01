-- Private server-side read functions for Phase 1b workspace pages.
GRANT CREATE ON SCHEMA app_private TO rendo_function_owner;

CREATE OR REPLACE FUNCTION app_private.get_school_subscription(p_school_id uuid)
RETURNS TABLE (
  subscription_id uuid,
  plan_key text,
  plan_name text,
  currency_code text,
  amount_minor bigint,
  billing_interval text,
  status text,
  effective_status text,
  trial_ends_at timestamptz,
  current_period_start timestamptz,
  current_period_end timestamptz,
  grace_ends_at timestamptz,
  read_only_until timestamptz,
  cancel_at_period_end boolean
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF app_private.requested_school_id() IS DISTINCT FROM p_school_id
     OR NOT app_private.is_active_member(p_school_id)
     OR NOT (
       app_private.has_school_permission(p_school_id, 'subscriptions.read')
       OR app_private.has_school_permission(p_school_id, 'subscriptions.manage')
     ) THEN
    RAISE EXCEPTION 'subscription read permission denied' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    sub.id,
    plan.plan_key,
    plan.name,
    plan.currency_code::text,
    plan.amount_minor,
    plan.billing_interval,
    sub.status,
    CASE
      WHEN sub.status = 'trial' AND sub.trial_ends_at < now() THEN 'read_only'
      WHEN sub.status = 'active' AND sub.current_period_end < now()
        AND sub.grace_ends_at >= now() THEN 'past_due'
      WHEN sub.status IN ('active', 'past_due') AND sub.grace_ends_at < now() THEN 'read_only'
      WHEN sub.status = 'read_only' AND sub.read_only_until < now() THEN 'suspended'
      ELSE sub.status
    END,
    sub.trial_ends_at,
    sub.current_period_start,
    sub.current_period_end,
    sub.grace_ends_at,
    sub.read_only_until,
    sub.cancel_at_period_end
  FROM public.school_subscriptions AS sub
  JOIN public.subscription_plans AS plan ON plan.id = sub.plan_id
  WHERE sub.school_id = p_school_id;
END
$function$;
ALTER FUNCTION app_private.get_school_subscription(uuid) OWNER TO rendo_function_owner;

CREATE OR REPLACE FUNCTION app_private.list_subscription_invoices(p_school_id uuid)
RETURNS TABLE (
  invoice_id uuid,
  invoice_number text,
  amount_minor bigint,
  currency_code text,
  period_start timestamptz,
  period_end timestamptz,
  due_at timestamptz,
  status text,
  issued_at timestamptz,
  paid_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF app_private.requested_school_id() IS DISTINCT FROM p_school_id
     OR NOT app_private.is_active_member(p_school_id)
     OR NOT (
       app_private.has_school_permission(p_school_id, 'subscriptions.read')
       OR app_private.has_school_permission(p_school_id, 'subscriptions.manage')
     ) THEN
    RAISE EXCEPTION 'subscription invoice read permission denied' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT i.id, i.invoice_number, i.amount_minor, i.currency_code::text,
         i.period_start, i.period_end, i.due_at, i.status, i.issued_at, i.paid_at
  FROM public.subscription_invoices AS i
  WHERE i.school_id = p_school_id
  ORDER BY i.issued_at DESC
  LIMIT 100;
END
$function$;
ALTER FUNCTION app_private.list_subscription_invoices(uuid) OWNER TO rendo_function_owner;

CREATE OR REPLACE FUNCTION app_private.get_school_modules(p_school_id uuid)
RETURNS TABLE (
  module_key text,
  name text,
  description text,
  is_core boolean,
  enabled boolean,
  plan_entitled boolean,
  dependencies text[]
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_plan_id uuid;
BEGIN
  IF app_private.requested_school_id() IS DISTINCT FROM p_school_id
     OR NOT app_private.is_active_member(p_school_id)
     OR NOT app_private.has_school_permission(p_school_id, 'modules.manage') THEN
    RAISE EXCEPTION 'module management permission denied' USING ERRCODE = '42501';
  END IF;

  SELECT plan_id INTO v_plan_id
  FROM public.school_subscriptions
  WHERE school_id = p_school_id;

  RETURN QUERY
  SELECT
    mc.module_key,
    mc.name,
    mc.description,
    mc.is_core,
    COALESCE(sm.enabled, false),
    EXISTS (
      SELECT 1 FROM public.subscription_plan_modules AS pm
      WHERE pm.plan_id = v_plan_id AND pm.module_key = mc.module_key AND pm.enabled = true
    ),
    COALESCE((
      SELECT array_agg(dep.depends_on_module_key ORDER BY dep.depends_on_module_key)
      FROM public.module_dependencies AS dep
      WHERE dep.module_key = mc.module_key
    ), ARRAY[]::text[])
  FROM public.module_catalog AS mc
  LEFT JOIN public.school_modules AS sm
    ON sm.school_id = p_school_id AND sm.module_key = mc.module_key
  ORDER BY mc.is_core DESC, mc.name;
END
$function$;
ALTER FUNCTION app_private.get_school_modules(uuid) OWNER TO rendo_function_owner;

CREATE OR REPLACE FUNCTION app_private.list_support_access_requests(p_school_id uuid)
RETURNS TABLE (
  request_id uuid,
  reason text,
  scope text[],
  requested_duration_minutes smallint,
  status text,
  created_at timestamptz,
  decided_at timestamptz,
  grant_id uuid,
  grant_expires_at timestamptz,
  grant_revoked_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF app_private.requested_school_id() IS DISTINCT FROM p_school_id
     OR NOT app_private.is_active_member(p_school_id)
     OR NOT app_private.has_school_permission(p_school_id, 'support.access.approve') THEN
    RAISE EXCEPTION 'support access management permission denied' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT r.id, r.reason, r.scope, r.requested_duration_minutes, r.status,
         r.created_at, r.decided_at, g.id, g.expires_at, g.revoked_at
  FROM public.support_access_requests AS r
  LEFT JOIN public.support_access_grants AS g ON g.request_id = r.id
  WHERE r.school_id = p_school_id
  ORDER BY r.created_at DESC
  LIMIT 100;
END
$function$;
ALTER FUNCTION app_private.list_support_access_requests(uuid) OWNER TO rendo_function_owner;

CREATE OR REPLACE FUNCTION app_private.list_school_export_requests(p_school_id uuid)
RETURNS TABLE (
  request_id uuid,
  reason text,
  status text,
  created_at timestamptz,
  reviewed_at timestamptz,
  rejection_reason text,
  released_at timestamptz,
  artifact_expires_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF app_private.requested_school_id() IS DISTINCT FROM p_school_id
     OR NOT app_private.is_active_member(p_school_id)
     OR NOT app_private.has_school_permission(p_school_id, 'exports.request') THEN
    RAISE EXCEPTION 'school export read permission denied' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT r.id, r.reason, r.status, r.created_at, r.reviewed_at,
         r.rejection_reason, r.released_at, a.expires_at
  FROM public.school_export_requests AS r
  LEFT JOIN public.school_export_artifacts AS a ON a.request_id = r.id
  WHERE r.school_id = p_school_id
  ORDER BY r.created_at DESC
  LIMIT 100;
END
$function$;
ALTER FUNCTION app_private.list_school_export_requests(uuid) OWNER TO rendo_function_owner;

CREATE OR REPLACE FUNCTION app_private.list_pending_school_exports()
RETURNS TABLE (
  request_id uuid,
  school_id uuid,
  school_name text,
  reason text,
  status text,
  created_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF NOT app_private.is_platform_owner() THEN
    RAISE EXCEPTION 'platform owner role required' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT r.id, r.school_id, s.name, r.reason, r.status, r.created_at
  FROM public.school_export_requests AS r
  JOIN public.schools AS s ON s.id = r.school_id
  WHERE r.status IN ('pending', 'approved', 'processing', 'ready')
  ORDER BY r.created_at ASC
  LIMIT 200;
END
$function$;
ALTER FUNCTION app_private.list_pending_school_exports() OWNER TO rendo_function_owner;

CREATE OR REPLACE FUNCTION app_private.list_pending_support_access_requests()
RETURNS TABLE (
  request_id uuid,
  school_id uuid,
  school_name text,
  reason text,
  scope text[],
  requested_duration_minutes smallint,
  created_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF NOT app_private.is_platform_support() THEN
    RAISE EXCEPTION 'platform support role required' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT r.id, r.school_id, s.name, r.reason, r.scope,
         r.requested_duration_minutes, r.created_at
  FROM public.support_access_requests AS r
  JOIN public.schools AS s ON s.id = r.school_id
  WHERE r.status = 'pending'
  ORDER BY r.created_at ASC
  LIMIT 200;
END
$function$;
ALTER FUNCTION app_private.list_pending_support_access_requests() OWNER TO rendo_function_owner;

REVOKE CREATE ON SCHEMA app_private FROM rendo_function_owner;

REVOKE ALL ON FUNCTION app_private.get_school_subscription(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION app_private.list_subscription_invoices(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION app_private.get_school_modules(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION app_private.list_support_access_requests(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION app_private.list_school_export_requests(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION app_private.list_pending_school_exports() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION app_private.list_pending_support_access_requests() FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION app_private.get_school_subscription(uuid) TO rendo_runtime;
GRANT EXECUTE ON FUNCTION app_private.list_subscription_invoices(uuid) TO rendo_runtime;
GRANT EXECUTE ON FUNCTION app_private.get_school_modules(uuid) TO rendo_runtime;
GRANT EXECUTE ON FUNCTION app_private.list_support_access_requests(uuid) TO rendo_runtime;
GRANT EXECUTE ON FUNCTION app_private.list_school_export_requests(uuid) TO rendo_runtime;
GRANT EXECUTE ON FUNCTION app_private.list_pending_school_exports() TO rendo_runtime;
GRANT EXECUTE ON FUNCTION app_private.list_pending_support_access_requests() TO rendo_runtime;
