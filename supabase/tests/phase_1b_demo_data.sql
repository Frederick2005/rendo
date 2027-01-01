-- Read-only demo data API: synthetic-only, paginated and non-sensitive.
DO $demo_tests$
DECLARE
  v_school_count integer;
  v_student_count bigint;
  v_school_id uuid;
  v_first_page uuid[];
  v_second_page uuid[];
  v_search_count integer;
  v_denied boolean := false;
BEGIN
  SELECT count(*), sum(student_count)
    INTO v_school_count, v_student_count
  FROM public.rendo_demo_schools();

  IF v_school_count <> 5 OR v_student_count <> 5000 THEN
    RAISE EXCEPTION 'Expected five demo schools and 5,000 learners; got % schools and % learners',
      v_school_count, v_student_count;
  END IF;

  IF (
    SELECT count(*) FROM public.schools
    WHERE slug LIKE 'rendo-demo-%' AND is_demo = true AND status = 'active'
  ) <> 5 THEN
    RAISE EXCEPTION 'All five seeded schools must be explicitly marked as active demo tenants';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.rendo_demo_schools()
    WHERE student_count NOT BETWEEN 500 AND 1500
       OR enrolled_count <> student_count
       OR class_count <> 13
       OR academic_year <> '2027'
  ) THEN
    RAISE EXCEPTION 'Demo school summary contains an unexpected count or academic structure';
  END IF;

  SELECT school_id INTO v_school_id
  FROM public.rendo_demo_schools()
  ORDER BY school_name
  LIMIT 1;

  SELECT array_agg(student_id ORDER BY student_number)
    INTO v_first_page
  FROM public.rendo_demo_students(v_school_id, '', 25, 0);

  SELECT array_agg(student_id ORDER BY student_number)
    INTO v_second_page
  FROM public.rendo_demo_students(v_school_id, '', 25, 25);

  IF coalesce(array_length(v_first_page, 1), 0) <> 25
     OR coalesce(array_length(v_second_page, 1), 0) <> 25
     OR v_first_page && v_second_page THEN
    RAISE EXCEPTION 'Demo student pagination is incomplete or returns duplicate learners';
  END IF;

  SELECT count(*) INTO v_search_count
  FROM public.rendo_demo_students(v_school_id, 'ADM-00001', 25, 0);

  IF v_search_count <> 1 THEN
    RAISE EXCEPTION 'Demo student search did not match the expected admission number';
  END IF;

  BEGIN
    PERFORM *
    FROM public.rendo_demo_students(
      '00000000-0000-0000-0000-000000000001'::uuid, '', 25, 0
    );
  EXCEPTION WHEN insufficient_privilege THEN
    v_denied := true;
  END;

  IF NOT v_denied THEN
    RAISE EXCEPTION 'Demo student function accepted a non-demo school identifier';
  END IF;

  IF NOT has_table_privilege('anon', 'public.students', 'SELECT') THEN
    RAISE EXCEPTION 'Anonymous demo users cannot read the explicitly public synthetic learner dataset';
  END IF;

  IF has_table_privilege('anon', 'public.students', 'INSERT')
     OR has_table_privilege('anon', 'public.students', 'UPDATE')
     OR has_table_privilege('anon', 'public.students', 'DELETE') THEN
    RAISE EXCEPTION 'Anonymous users unexpectedly have direct student write privileges';
  END IF;

  IF has_table_privilege('anon', 'public.school_settings', 'SELECT') THEN
    RAISE EXCEPTION 'Anonymous users unexpectedly have access to private school settings JSON';
  END IF;

  IF has_table_privilege('anon', 'public.school_memberships', 'SELECT') THEN
    RAISE EXCEPTION 'Anonymous users unexpectedly have membership table SELECT';
  END IF;
END
$demo_tests$;

-- Verify the read-only RPCs are callable with the anonymous Data API role.
BEGIN;
SET LOCAL ROLE anon;
SELECT count(*) FROM public.rendo_demo_schools();
SELECT count(*) FROM public.rendo_demo_students(
  (SELECT school_id FROM public.rendo_demo_schools() ORDER BY school_name LIMIT 1),
  '',
  10,
  0
);
SELECT count(*) FROM public.students;
ROLLBACK;
