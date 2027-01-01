-- The public demo read RPCs do not need SECURITY DEFINER. Grant only the
-- exact columns required and constrain anon visibility with demo-only RLS.
ALTER TABLE public.module_catalog ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.module_catalog, public.school_modules FROM anon;
GRANT SELECT (module_key, name, description, is_core)
  ON public.module_catalog TO anon;
GRANT SELECT (school_id, module_key, enabled)
  ON public.school_modules TO anon;

DROP POLICY IF EXISTS module_catalog_demo_anon_read ON public.module_catalog;
CREATE POLICY module_catalog_demo_anon_read
  ON public.module_catalog FOR SELECT TO anon
  USING (true);

DROP POLICY IF EXISTS school_modules_demo_anon_read ON public.school_modules;
CREATE POLICY school_modules_demo_anon_read
  ON public.school_modules FOR SELECT TO anon
  USING (
    EXISTS (
      SELECT 1 FROM public.schools AS s
      WHERE s.id = school_id AND s.is_demo = true
    )
  );

REVOKE ALL ON public.school_subscriptions, public.subscription_plans FROM anon;
GRANT SELECT (school_id, plan_id, status, current_period_end, grace_ends_at)
  ON public.school_subscriptions TO anon;
GRANT SELECT (id, plan_key, name, currency_code, amount_minor, billing_interval)
  ON public.subscription_plans TO anon;

DROP POLICY IF EXISTS school_subscriptions_demo_anon_read ON public.school_subscriptions;
CREATE POLICY school_subscriptions_demo_anon_read
  ON public.school_subscriptions FOR SELECT TO anon
  USING (
    EXISTS (
      SELECT 1 FROM public.schools AS s
      WHERE s.id = school_id AND s.is_demo = true
    )
  );

DROP POLICY IF EXISTS subscription_plans_demo_anon_read ON public.subscription_plans;
CREATE POLICY subscription_plans_demo_anon_read
  ON public.subscription_plans FOR SELECT TO anon
  USING (
    EXISTS (
      SELECT 1
      FROM public.school_subscriptions AS sub
      JOIN public.schools AS s ON s.id = sub.school_id
      WHERE sub.plan_id = subscription_plans.id AND s.is_demo = true
    )
  );

CREATE OR REPLACE FUNCTION public.rendo_demo_modules(p_school_id uuid)
RETURNS TABLE (
  module_key text,
  name text,
  description text,
  is_core boolean,
  enabled boolean
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT mc.module_key, mc.name, mc.description, mc.is_core,
         COALESCE(sm.enabled, false)
  FROM public.schools AS s
  CROSS JOIN public.module_catalog AS mc
  LEFT JOIN public.school_modules AS sm
    ON sm.school_id = s.id AND sm.module_key = mc.module_key
  WHERE s.id = p_school_id AND s.is_demo = true
  ORDER BY mc.is_core DESC, mc.name;
$function$;

CREATE OR REPLACE FUNCTION public.rendo_demo_subscription(p_school_id uuid)
RETURNS TABLE (
  plan_key text,
  plan_name text,
  currency_code text,
  amount_minor bigint,
  billing_interval text,
  status text,
  current_period_end timestamptz,
  grace_ends_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT p.plan_key, p.name, p.currency_code::text, p.amount_minor,
         p.billing_interval, sub.status, sub.current_period_end, sub.grace_ends_at
  FROM public.schools AS s
  JOIN public.school_subscriptions AS sub ON sub.school_id = s.id
  JOIN public.subscription_plans AS p ON p.id = sub.plan_id
  WHERE s.id = p_school_id AND s.is_demo = true;
$function$;

REVOKE ALL ON FUNCTION public.rendo_demo_modules(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rendo_demo_subscription(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rendo_demo_modules(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rendo_demo_subscription(uuid) TO anon, authenticated;
