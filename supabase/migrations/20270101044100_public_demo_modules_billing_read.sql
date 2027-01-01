-- Safe, read-only public preview of the synthetic demo schools' module and
-- subscription settings. Mutations remain server-only and membership-gated.
GRANT CREATE ON SCHEMA public TO postgres;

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
SECURITY DEFINER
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
SECURITY DEFINER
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
