-- Public read-only access to the explicitly synthetic Rendo demo dataset.
-- No real school, learner, guardian, staff, financial or identity records are exposed.
-- All demo reads are limited to schools marked by the guarded demo seed.

GRANT SELECT ON public.schools, public.school_settings, public.students,
  public.student_enrolments, public.classes, public.class_levels, public.academic_years
TO rendo_function_owner;

CREATE POLICY schools_demo_read_for_function_owner
  ON public.schools
  FOR SELECT
  TO rendo_function_owner
  USING (slug LIKE 'rendo-demo-%' AND status = 'active');

CREATE POLICY school_settings_demo_read_for_function_owner
  ON public.school_settings
  FOR SELECT
  TO rendo_function_owner
  USING (
    EXISTS (
      SELECT 1
      FROM public.schools AS s
      WHERE s.id = school_settings.school_id
        AND s.slug LIKE 'rendo-demo-%'
        AND s.status = 'active'
    )
  );

CREATE POLICY students_demo_read_for_function_owner
  ON public.students
  FOR SELECT
  TO rendo_function_owner
  USING (
    EXISTS (
      SELECT 1
      FROM public.schools AS s
      WHERE s.id = students.school_id
        AND s.slug LIKE 'rendo-demo-%'
        AND s.status = 'active'
    )
  );

CREATE POLICY student_enrolments_demo_read_for_function_owner
  ON public.student_enrolments
  FOR SELECT
  TO rendo_function_owner
  USING (
    EXISTS (
      SELECT 1
      FROM public.schools AS s
      WHERE s.id = student_enrolments.school_id
        AND s.slug LIKE 'rendo-demo-%'
        AND s.status = 'active'
    )
  );

CREATE POLICY classes_demo_read_for_function_owner
  ON public.classes
  FOR SELECT
  TO rendo_function_owner
  USING (
    EXISTS (
      SELECT 1
      FROM public.schools AS s
      WHERE s.id = classes.school_id
        AND s.slug LIKE 'rendo-demo-%'
        AND s.status = 'active'
    )
  );

CREATE POLICY class_levels_demo_read_for_function_owner
  ON public.class_levels
  FOR SELECT
  TO rendo_function_owner
  USING (
    EXISTS (
      SELECT 1
      FROM public.schools AS s
      WHERE s.id = class_levels.school_id
        AND s.slug LIKE 'rendo-demo-%'
        AND s.status = 'active'
    )
  );

CREATE POLICY academic_years_demo_read_for_function_owner
  ON public.academic_years
  FOR SELECT
  TO rendo_function_owner
  USING (
    EXISTS (
      SELECT 1
      FROM public.schools AS s
      WHERE s.id = academic_years.school_id
        AND s.slug LIKE 'rendo-demo-%'
        AND s.status = 'active'
    )
  );

GRANT CREATE ON SCHEMA public TO rendo_function_owner;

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
    count(DISTINCT st.id),
    count(DISTINCT e.student_id) FILTER (WHERE e.status = 'active'),
    count(DISTINCT c.id),
    max(ay.name)
  FROM public.schools AS s
  JOIN public.school_settings AS ss ON ss.school_id = s.id
  LEFT JOIN public.students AS st ON st.school_id = s.id
  LEFT JOIN public.student_enrolments AS e ON e.school_id = s.id
  LEFT JOIN public.classes AS c ON c.school_id = s.id
  LEFT JOIN public.academic_years AS ay ON ay.school_id = s.id AND ay.status = 'active'
  WHERE s.slug LIKE 'rendo-demo-%'
    AND s.status = 'active'
    AND ss.settings ->> 'demo' = 'true'
  GROUP BY s.id, s.slug, s.name, ss.settings, s.currency_code, s.status
  ORDER BY s.name
$function$;

ALTER FUNCTION public.rendo_demo_schools() OWNER TO rendo_function_owner;
REVOKE ALL ON FUNCTION public.rendo_demo_schools() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rendo_demo_schools() TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.rendo_demo_students(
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
    FROM public.schools AS s
    JOIN public.school_settings AS ss ON ss.school_id = s.id
    WHERE s.id = p_school_id
      AND s.slug LIKE 'rendo-demo-%'
      AND s.status = 'active'
      AND ss.settings ->> 'demo' = 'true'
  ) THEN
    RAISE EXCEPTION 'demo school not found' USING ERRCODE = '42501';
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
  FROM public.students AS st
  LEFT JOIN LATERAL (
    SELECT
      c.name::text AS class_name,
      c.code::text AS class_code,
      e.roll_number::text AS roll_number,
      e.status::text AS enrolment_status
    FROM public.student_enrolments AS e
    JOIN public.classes AS c
      ON c.id = e.class_id AND c.school_id = e.school_id
    WHERE e.school_id = st.school_id
      AND e.student_id = st.id
    ORDER BY e.start_date DESC, e.created_at DESC
    LIMIT 1
  ) AS current_enrolment ON true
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

ALTER FUNCTION public.rendo_demo_students(uuid, text, integer, integer)
  OWNER TO rendo_function_owner;
REVOKE ALL ON FUNCTION public.rendo_demo_students(uuid, text, integer, integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rendo_demo_students(uuid, text, integer, integer)
  TO anon, authenticated;

COMMENT ON FUNCTION public.rendo_demo_schools() IS
  'Read-only public catalogue for explicitly synthetic Rendo demo schools only.';
COMMENT ON FUNCTION public.rendo_demo_students(uuid, text, integer, integer) IS
  'Read-only paginated learner list for explicitly synthetic Rendo demo schools only.';

REVOKE CREATE ON SCHEMA public FROM rendo_function_owner;
