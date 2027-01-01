-- Avoid multiplying learner, enrolment and class rows in the demo school summary.
CREATE OR REPLACE FUNCTION public.rendo_demo_schools()
RETURNS TABLE (
  school_id uuid,
  slug text,
  school_name text,
  district text,
  currency_code text,
  school_status text,
  student_count bigint,
  enrolled_count bigint,
  class_count bigint,
  academic_year text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT
    s.id,
    s.slug,
    s.name,
    COALESCE(ss.settings ->> 'district', ''),
    s.currency_code::text,
    s.status,
    (SELECT count(*) FROM public.students AS st WHERE st.school_id = s.id),
    (SELECT count(DISTINCT e.student_id)
       FROM public.student_enrolments AS e
      WHERE e.school_id = s.id AND e.status = 'active'),
    (SELECT count(*) FROM public.classes AS c WHERE c.school_id = s.id),
    (SELECT max(ay.name)
       FROM public.academic_years AS ay
      WHERE ay.school_id = s.id AND ay.status = 'active')
  FROM public.schools AS s
  JOIN public.school_settings AS ss ON ss.school_id = s.id
  WHERE s.slug LIKE 'rendo-demo-%'
    AND s.status = 'active'
    AND ss.settings ->> 'demo' = 'true'
  ORDER BY s.name
$function$;
