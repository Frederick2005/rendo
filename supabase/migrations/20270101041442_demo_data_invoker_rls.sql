-- The demo catalogue is intentionally public, but only for rows in the guarded
-- synthetic demo schools. Use invoker functions so the API does not rely on
-- public SECURITY DEFINER execution.

GRANT SELECT ON public.schools, public.school_settings, public.students,
  public.student_enrolments, public.classes, public.class_levels, public.academic_years
TO anon;

CREATE POLICY schools_demo_anon_read
  ON public.schools
  FOR SELECT
  TO anon
  USING (slug LIKE 'rendo-demo-%' AND status = 'active');

CREATE POLICY school_settings_demo_anon_read
  ON public.school_settings
  FOR SELECT
  TO anon
  USING (
    EXISTS (
      SELECT 1
      FROM public.schools AS s
      WHERE s.id = school_settings.school_id
        AND s.slug LIKE 'rendo-demo-%'
        AND s.status = 'active'
    )
  );

CREATE POLICY students_demo_anon_read
  ON public.students
  FOR SELECT
  TO anon
  USING (
    EXISTS (
      SELECT 1
      FROM public.schools AS s
      WHERE s.id = students.school_id
        AND s.slug LIKE 'rendo-demo-%'
        AND s.status = 'active'
    )
  );

CREATE POLICY student_enrolments_demo_anon_read
  ON public.student_enrolments
  FOR SELECT
  TO anon
  USING (
    EXISTS (
      SELECT 1
      FROM public.schools AS s
      WHERE s.id = student_enrolments.school_id
        AND s.slug LIKE 'rendo-demo-%'
        AND s.status = 'active'
    )
  );

CREATE POLICY classes_demo_anon_read
  ON public.classes
  FOR SELECT
  TO anon
  USING (
    EXISTS (
      SELECT 1
      FROM public.schools AS s
      WHERE s.id = classes.school_id
        AND s.slug LIKE 'rendo-demo-%'
        AND s.status = 'active'
    )
  );

CREATE POLICY class_levels_demo_anon_read
  ON public.class_levels
  FOR SELECT
  TO anon
  USING (
    EXISTS (
      SELECT 1
      FROM public.schools AS s
      WHERE s.id = class_levels.school_id
        AND s.slug LIKE 'rendo-demo-%'
        AND s.status = 'active'
    )
  );

CREATE POLICY academic_years_demo_anon_read
  ON public.academic_years
  FOR SELECT
  TO anon
  USING (
    EXISTS (
      SELECT 1
      FROM public.schools AS s
      WHERE s.id = academic_years.school_id
        AND s.slug LIKE 'rendo-demo-%'
        AND s.status = 'active'
    )
  );

ALTER FUNCTION public.rendo_demo_schools() SECURITY INVOKER;
ALTER FUNCTION public.rendo_demo_students(uuid, text, integer, integer) SECURITY INVOKER;
