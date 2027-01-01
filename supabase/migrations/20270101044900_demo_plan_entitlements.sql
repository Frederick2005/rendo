-- Expose only the plan's module-entitlement booleans for synthetic demo schools.
GRANT SELECT (plan_id, module_key, enabled)
  ON public.subscription_plan_modules TO anon;

DROP POLICY IF EXISTS subscription_plan_modules_demo_anon_read ON public.subscription_plan_modules;
CREATE POLICY subscription_plan_modules_demo_anon_read
  ON public.subscription_plan_modules FOR SELECT TO anon
  USING (
    EXISTS (
      SELECT 1
      FROM public.school_subscriptions AS sub
      JOIN public.schools AS s ON s.id = sub.school_id
      WHERE sub.plan_id = subscription_plan_modules.plan_id
        AND s.is_demo = true
    )
  );

DROP FUNCTION public.rendo_demo_modules(uuid);

CREATE FUNCTION public.rendo_demo_modules(p_school_id uuid)
RETURNS TABLE (
  module_key text,
  name text,
  description text,
  is_core boolean,
  enabled boolean,
  plan_entitled boolean
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT mc.module_key, mc.name, mc.description, mc.is_core,
         COALESCE(sm.enabled, false),
         COALESCE(pm.enabled, false)
  FROM public.schools AS s
  JOIN public.school_subscriptions AS sub ON sub.school_id = s.id
  CROSS JOIN public.module_catalog AS mc
  LEFT JOIN public.school_modules AS sm
    ON sm.school_id = s.id AND sm.module_key = mc.module_key
  LEFT JOIN public.subscription_plan_modules AS pm
    ON pm.plan_id = sub.plan_id AND pm.module_key = mc.module_key
  WHERE s.id = p_school_id AND s.is_demo = true
  ORDER BY mc.is_core DESC, mc.name;
$function$;

REVOKE ALL ON FUNCTION public.rendo_demo_modules(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rendo_demo_modules(uuid) TO anon, authenticated;
