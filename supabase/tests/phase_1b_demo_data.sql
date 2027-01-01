-- Synthetic demo data remains present, but no anonymous role may read it.
DO $demo_tests$
DECLARE
  v_school_count integer;
  v_student_count bigint;
BEGIN
  SELECT count(*) INTO v_school_count
  FROM public.schools
  WHERE is_demo = true AND slug LIKE 'rendo-demo-%' AND status = 'active';

  SELECT count(*) INTO v_student_count
  FROM public.students st
  JOIN public.schools sc ON sc.id = st.school_id
  WHERE sc.is_demo = true AND sc.slug LIKE 'rendo-demo-%' AND sc.status = 'active';

  IF v_school_count <> 5 OR v_student_count <> 5000 THEN
    RAISE EXCEPTION 'Expected five demo schools and 5,000 learners; got % schools and % learners',
      v_school_count, v_student_count;
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.schools sc
    WHERE sc.is_demo = true AND sc.slug LIKE 'rendo-demo-%'
      AND (SELECT count(*) FROM public.students st WHERE st.school_id = sc.id)
          NOT BETWEEN 500 AND 1500
  ) THEN
    RAISE EXCEPTION 'Every demo school must contain 500–1,500 learners';
  END IF;

  IF has_table_privilege('anon', 'public.students', 'SELECT')
     OR has_table_privilege('anon', 'public.schools', 'SELECT')
     OR has_table_privilege('anon', 'public.student_enrolments', 'SELECT') THEN
    RAISE EXCEPTION 'Anonymous role unexpectedly has school or learner table access';
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND 'anon' = ANY (roles)
  ) THEN
    RAISE EXCEPTION 'Anonymous RLS policies remain in the public schema';
  END IF;

  IF to_regprocedure('public.rendo_demo_schools()') IS NOT NULL
     OR to_regprocedure('public.rendo_demo_students(uuid,text,integer,integer)') IS NOT NULL
     OR to_regprocedure('public.rendo_demo_modules(uuid)') IS NOT NULL
     OR to_regprocedure('public.rendo_demo_subscription(uuid)') IS NOT NULL THEN
    RAISE EXCEPTION 'A public demo RPC remains installed';
  END IF;

  IF pg_has_role('postgres', 'rendo_server_login', 'MEMBER') THEN
    RAISE EXCEPTION 'Test-only server-login membership leaked into the migration state';
  END IF;
END
$demo_tests$;

-- PostgREST must reject anonymous access to the school and learner tables.
BEGIN;
SET LOCAL ROLE anon;
DO $anon_denied$
DECLARE
  v_denied boolean := false;
BEGIN
  BEGIN
    PERFORM 1 FROM public.students LIMIT 1;
  EXCEPTION WHEN insufficient_privilege THEN
    v_denied := true;
  END;
  IF NOT v_denied THEN
    RAISE EXCEPTION 'Anonymous role could read learner rows';
  END IF;
END
$anon_denied$;
ROLLBACK;
