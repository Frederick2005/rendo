-- Keep public demo reads away from the private school_settings JSON document.
-- Mark the synthetic schools explicitly and expose only the district field needed by the demo.

ALTER TABLE public.schools
  ADD COLUMN IF NOT EXISTS district text,
  ADD COLUMN IF NOT EXISTS is_demo boolean NOT NULL DEFAULT false;

UPDATE public.schools AS s
SET district = COALESCE(ss.settings ->> 'district', ''),
    is_demo = true
FROM public.school_settings AS ss
WHERE ss.school_id = s.id
  AND s.slug LIKE 'rendo-demo-%'
  AND s.status = 'active';

REVOKE SELECT ON public.school_settings FROM anon;
DROP POLICY IF EXISTS school_settings_demo_anon_read ON public.school_settings;

DROP POLICY IF EXISTS schools_demo_anon_read ON public.schools;
CREATE POLICY schools_demo_anon_read
  ON public.schools
  FOR SELECT
  TO anon
  USING (is_demo = true AND status = 'active');

DROP POLICY IF EXISTS students_demo_anon_read ON public.students;
CREATE POLICY students_demo_anon_read
  ON public.students
  FOR SELECT
  TO anon
  USING (
    EXISTS (
      SELECT 1 FROM public.schools AS s
      WHERE s.id = students.school_id
        AND s.is_demo = true
        AND s.status = 'active'
    )
  );

DROP POLICY IF EXISTS student_enrolments_demo_anon_read ON public.student_enrolments;
CREATE POLICY student_enrolments_demo_anon_read
  ON public.student_enrolments
  FOR SELECT
  TO anon
  USING (
    EXISTS (
      SELECT 1 FROM public.schools AS s
      WHERE s.id = student_enrolments.school_id
        AND s.is_demo = true
        AND s.status = 'active'
    )
  );

DROP POLICY IF EXISTS classes_demo_anon_read ON public.classes;
CREATE POLICY classes_demo_anon_read
  ON public.classes
  FOR SELECT
  TO anon
  USING (
    EXISTS (
      SELECT 1 FROM public.schools AS s
      WHERE s.id = classes.school_id
        AND s.is_demo = true
        AND s.status = 'active'
    )
  );

DROP POLICY IF EXISTS class_levels_demo_anon_read ON public.class_levels;
CREATE POLICY class_levels_demo_anon_read
  ON public.class_levels
  FOR SELECT
  TO anon
  USING (
    EXISTS (
      SELECT 1 FROM public.schools AS s
      WHERE s.id = class_levels.school_id
        AND s.is_demo = true
        AND s.status = 'active'
    )
  );

DROP POLICY IF EXISTS academic_years_demo_anon_read ON public.academic_years;
CREATE POLICY academic_years_demo_anon_read
  ON public.academic_years
  FOR SELECT
  TO anon
  USING (
    EXISTS (
      SELECT 1 FROM public.schools AS s
      WHERE s.id = academic_years.school_id
        AND s.is_demo = true
        AND s.status = 'active'
    )
  );

DROP POLICY IF EXISTS schools_demo_read_for_function_owner ON public.schools;
CREATE POLICY schools_demo_read_for_function_owner
  ON public.schools
  FOR SELECT
  TO rendo_function_owner
  USING (is_demo = true AND status = 'active');

DROP POLICY IF EXISTS students_demo_read_for_function_owner ON public.students;
CREATE POLICY students_demo_read_for_function_owner
  ON public.students
  FOR SELECT
  TO rendo_function_owner
  USING (
    EXISTS (
      SELECT 1 FROM public.schools AS s
      WHERE s.id = students.school_id
        AND s.is_demo = true
        AND s.status = 'active'
    )
  );

DROP POLICY IF EXISTS student_enrolments_demo_read_for_function_owner ON public.student_enrolments;
CREATE POLICY student_enrolments_demo_read_for_function_owner
  ON public.student_enrolments
  FOR SELECT
  TO rendo_function_owner
  USING (
    EXISTS (
      SELECT 1 FROM public.schools AS s
      WHERE s.id = student_enrolments.school_id
        AND s.is_demo = true
        AND s.status = 'active'
    )
  );

DROP POLICY IF EXISTS classes_demo_read_for_function_owner ON public.classes;
CREATE POLICY classes_demo_read_for_function_owner
  ON public.classes
  FOR SELECT
  TO rendo_function_owner
  USING (
    EXISTS (
      SELECT 1 FROM public.schools AS s
      WHERE s.id = classes.school_id
        AND s.is_demo = true
        AND s.status = 'active'
    )
  );

DROP POLICY IF EXISTS class_levels_demo_read_for_function_owner ON public.class_levels;
CREATE POLICY class_levels_demo_read_for_function_owner
  ON public.class_levels
  FOR SELECT
  TO rendo_function_owner
  USING (
    EXISTS (
      SELECT 1 FROM public.schools AS s
      WHERE s.id = class_levels.school_id
        AND s.is_demo = true
        AND s.status = 'active'
    )
  );

DROP POLICY IF EXISTS academic_years_demo_read_for_function_owner ON public.academic_years;
CREATE POLICY academic_years_demo_read_for_function_owner
  ON public.academic_years
  FOR SELECT
  TO rendo_function_owner
  USING (
    EXISTS (
      SELECT 1 FROM public.schools AS s
      WHERE s.id = academic_years.school_id
        AND s.is_demo = true
        AND s.status = 'active'
    )
  );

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
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT
    s.id,
    s.slug,
    s.name,
    COALESCE(s.district, ''),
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
  WHERE s.is_demo = true
    AND s.status = 'active'
  ORDER BY s.name
$function$;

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
SECURITY INVOKER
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
    WHERE s.id = p_school_id
      AND s.is_demo = true
      AND s.status = 'active'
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
