-- TEST-ONLY setup for authenticated synthetic demo reads.
-- This file is run by local CI and manually on the Rendo Test project only.
-- It is deliberately not a production migration.

GRANT CREATE ON SCHEMA app_private TO rendo_function_owner;

CREATE OR REPLACE FUNCTION app_private.list_demo_schools_for_current_user()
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
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  RETURN QUERY
  SELECT
    s.id,
    s.slug,
    s.name,
    COALESCE(ss.settings ->> 'district', ''),
    s.currency_code::text,
    s.status,
    (SELECT count(*) FROM public.students st WHERE st.school_id = s.id),
    (SELECT count(DISTINCT e.student_id)
       FROM public.student_enrolments e
      WHERE e.school_id = s.id AND e.status = 'active'),
    (SELECT count(*) FROM public.classes c WHERE c.school_id = s.id),
    (SELECT max(ay.name)
       FROM public.academic_years ay
      WHERE ay.school_id = s.id AND ay.status = 'active')
  FROM public.schools s
  JOIN public.school_settings ss ON ss.school_id = s.id
  WHERE s.is_demo = true
    AND s.status = 'active'
    AND ss.settings ->> 'demo' = 'true'
    AND app_private.is_active_member(s.id)
    AND app_private.has_school_permission(s.id, 'students.read')
  ORDER BY s.name;
END
$function$;

CREATE OR REPLACE FUNCTION app_private.list_demo_students_for_current_user(
  p_school_id uuid,
  p_search text DEFAULT NULL,
  p_limit integer DEFAULT 50,
  p_offset integer DEFAULT 0
)
RETURNS TABLE (
  student_id uuid,
  student_number text,
  admission_number text,
  first_name text,
  last_name text,
  other_names text,
  student_status text,
  admission_date date,
  class_name text,
  class_code text,
  roll_number text,
  enrolment_status text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF p_school_id IS NULL
     OR p_limit IS NULL OR p_limit < 1 OR p_limit > 100
     OR p_offset IS NULL OR p_offset < 0 OR p_offset > 1500
     OR (p_search IS NOT NULL AND length(p_search) > 100) THEN
    RAISE EXCEPTION 'invalid demo student query';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.schools s
    JOIN public.school_settings ss ON ss.school_id = s.id
    WHERE s.id = p_school_id
      AND s.is_demo = true
      AND s.status = 'active'
      AND ss.settings ->> 'demo' = 'true'
  ) OR NOT app_private.has_school_permission(p_school_id, 'students.read') THEN
    RAISE EXCEPTION 'demo school access denied' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    st.id,
    st.student_number::text,
    st.admission_number::text,
    st.first_name::text,
    st.last_name::text,
    st.other_names::text,
    st.status::text,
    st.admission_date,
    current_enrolment.class_name,
    current_enrolment.class_code,
    current_enrolment.roll_number,
    current_enrolment.enrolment_status
  FROM public.students st
  LEFT JOIN LATERAL (
    SELECT
      c.name::text AS class_name,
      c.code::text AS class_code,
      e.roll_number::text AS roll_number,
      e.status::text AS enrolment_status
    FROM public.student_enrolments e
    JOIN public.classes c ON c.id = e.class_id AND c.school_id = e.school_id
    WHERE e.school_id = st.school_id AND e.student_id = st.id
    ORDER BY e.start_date DESC, e.created_at DESC
    LIMIT 1
  ) current_enrolment ON true
  WHERE st.school_id = p_school_id
    AND (
      p_search IS NULL OR btrim(p_search) = ''
      OR concat_ws(' ', st.first_name, st.last_name, st.other_names,
                   st.student_number, st.admission_number,
                   current_enrolment.class_name, current_enrolment.class_code)
         ILIKE '%' || btrim(p_search) || '%'
    )
  ORDER BY st.student_number
  LIMIT p_limit
  OFFSET p_offset;
END
$function$;

ALTER FUNCTION app_private.list_demo_schools_for_current_user()
  OWNER TO rendo_function_owner;
ALTER FUNCTION app_private.list_demo_students_for_current_user(uuid, text, integer, integer)
  OWNER TO rendo_function_owner;
REVOKE CREATE ON SCHEMA app_private FROM rendo_function_owner;

REVOKE ALL ON FUNCTION app_private.list_demo_schools_for_current_user()
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION app_private.list_demo_students_for_current_user(uuid, text, integer, integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION app_private.list_demo_schools_for_current_user()
  TO rendo_runtime;
GRANT EXECUTE ON FUNCTION app_private.list_demo_students_for_current_user(uuid, text, integer, integer)
  TO rendo_runtime;
