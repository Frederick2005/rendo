-- Demo data and authenticated demo-read checks. The seed is test-only
-- (supabase/seed.sql); demo access functions are installed by
-- supabase/tests/demo_access_setup.sql, never by production migrations.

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
    RAISE EXCEPTION 'Every demo school must contain 500 to 1,500 learners';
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

  IF EXISTS (
    SELECT 1
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND has_function_privilege('anon', p.oid, 'EXECUTE')
  ) THEN
    RAISE EXCEPTION 'Anonymous role can execute a public-schema function';
  END IF;

  IF to_regprocedure('public.rendo_demo_schools()') IS NOT NULL
     OR to_regprocedure('public.rendo_demo_students(uuid,text,integer,integer)') IS NOT NULL
     OR to_regprocedure('public.rendo_demo_modules(uuid)') IS NOT NULL
     OR to_regprocedure('public.rendo_demo_subscription(uuid)') IS NOT NULL THEN
    RAISE EXCEPTION 'A public demo RPC remains installed';
  END IF;

  IF to_regprocedure('app_private.list_demo_schools_for_current_user()') IS NULL
     OR to_regprocedure('app_private.list_demo_students_for_current_user(uuid,text,integer,integer)') IS NULL THEN
    RAISE EXCEPTION 'Authenticated test-only demo functions were not installed';
  END IF;

  IF NOT has_function_privilege('rendo_runtime', 'app_private.list_demo_schools_for_current_user()', 'EXECUTE')
     OR NOT has_function_privilege('rendo_runtime', 'app_private.list_demo_students_for_current_user(uuid,text,integer,integer)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Runtime role cannot execute the authenticated demo functions';
  END IF;

  IF has_function_privilege('anon', 'app_private.list_demo_schools_for_current_user()', 'EXECUTE')
     OR has_function_privilege('authenticated', 'app_private.list_demo_schools_for_current_user()', 'EXECUTE')
     OR has_function_privilege('anon', 'app_private.list_demo_students_for_current_user(uuid,text,integer,integer)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'app_private.list_demo_students_for_current_user(uuid,text,integer,integer)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Demo functions are executable by anon or authenticated directly';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_auth_members
    WHERE roleid = 'rendo_server_login'::regrole
      AND member = 'postgres'::regrole
      AND grantor = 'postgres'::regrole
  ) THEN
    RAISE EXCEPTION 'The rollback-scoped test grant made by postgres persisted';
  END IF;
END
$demo_tests$;

-- PostgREST must reject anonymous access to school and learner tables.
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

-- Prove that authenticated demo functions isolate two synthetic schools.
-- Every row and the temporary role grant are rolled back at the end.
BEGIN;
GRANT rendo_server_login TO postgres;

DO $create_demo_test_memberships$
DECLARE
  v_lakeview uuid;
  v_greenhill uuid;
  v_user_a uuid := '99999991-1111-4111-8111-111111111111';
  v_user_b uuid := '99999992-2222-4222-8222-222222222222';
  v_public_user_a uuid;
  v_public_user_b uuid;
  v_role_a uuid;
  v_role_b uuid;
  v_membership_a uuid;
  v_membership_b uuid;
BEGIN
  SELECT id INTO STRICT v_lakeview FROM public.schools WHERE slug = 'rendo-demo-lakeview';
  SELECT id INTO STRICT v_greenhill FROM public.schools WHERE slug = 'rendo-demo-greenhill';

  INSERT INTO auth.users (
    id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at
  ) VALUES
    (v_user_a, 'authenticated', 'authenticated',
     'sql-demo-lakeview@example.com', '', now(),
     '{"provider":"email","providers":["email"]}', '{}', now(), now()),
    (v_user_b, 'authenticated', 'authenticated',
     'sql-demo-greenhill@example.com', '', now(),
     '{"provider":"email","providers":["email"]}', '{}', now(), now());

  SELECT id INTO STRICT v_public_user_a FROM public.users WHERE auth_user_id = v_user_a;
  SELECT id INTO STRICT v_public_user_b FROM public.users WHERE auth_user_id = v_user_b;

  INSERT INTO public.roles (school_id, role_key, name, description, is_system_role)
  VALUES
    (v_lakeview, 'sql_demo_reader', 'SQL demo reader', 'Rollback-scoped tenant isolation test', true),
    (v_greenhill, 'sql_demo_reader', 'SQL demo reader', 'Rollback-scoped tenant isolation test', true);

  SELECT id INTO STRICT v_role_a FROM public.roles
  WHERE school_id = v_lakeview AND role_key = 'sql_demo_reader';
  SELECT id INTO STRICT v_role_b FROM public.roles
  WHERE school_id = v_greenhill AND role_key = 'sql_demo_reader';

  INSERT INTO public.role_permissions (school_id, role_id, permission_key)
  VALUES (v_lakeview, v_role_a, 'students.read'),
         (v_greenhill, v_role_b, 'students.read');

  INSERT INTO public.school_memberships (school_id, user_id, status, joined_at)
  VALUES (v_lakeview, v_public_user_a, 'active', now())
  RETURNING id INTO v_membership_a;
  INSERT INTO public.school_memberships (school_id, user_id, status, joined_at)
  VALUES (v_greenhill, v_public_user_b, 'active', now())
  RETURNING id INTO v_membership_b;

  INSERT INTO public.membership_roles (school_id, membership_id, role_id)
  VALUES (v_lakeview, v_membership_a, v_role_a),
         (v_greenhill, v_membership_b, v_role_b);
END
$create_demo_test_memberships$;

SELECT set_config('test.lakeview_id',
  (SELECT id::text FROM public.schools WHERE slug='rendo-demo-lakeview'), true);
SELECT set_config('test.greenhill_id',
  (SELECT id::text FROM public.schools WHERE slug='rendo-demo-greenhill'), true);

SET LOCAL ROLE rendo_server_login;
SET LOCAL ROLE rendo_runtime;

SELECT set_config('request.jwt.claim.sub', '99999991-1111-4111-8111-111111111111', true);
SELECT set_config('request.jwt.claims', '{"sub":"99999991-1111-4111-8111-111111111111","role":"authenticated","aal":"aal1"}', true);
SELECT set_config('app.requested_school_id', current_setting('test.lakeview_id'), true);
SELECT set_config('request.headers',
  jsonb_build_object('x-school-id',current_setting('test.lakeview_id'))::text, true);

DO $tenant_isolation$
DECLARE
  v_lakeview uuid;
  v_greenhill uuid;
  v_school_count integer;
  v_student_count integer;
  v_denied boolean := false;
BEGIN
  v_lakeview := current_setting('test.lakeview_id')::uuid;
  v_greenhill := current_setting('test.greenhill_id')::uuid;

  SELECT count(*) INTO v_school_count
  FROM app_private.list_demo_schools_for_current_user();
  IF v_school_count <> 1 THEN
    RAISE EXCEPTION 'Lakeview user expected one visible school, received %', v_school_count;
  END IF;

  SELECT count(*) INTO v_student_count
  FROM app_private.list_demo_students_for_current_user(v_lakeview, NULL, 3, 0);
  IF v_student_count <> 3 THEN
    RAISE EXCEPTION 'Lakeview user expected three learners, received %', v_student_count;
  END IF;

  BEGIN
    PERFORM 1
    FROM app_private.list_demo_students_for_current_user(v_greenhill, NULL, 3, 0);
  EXCEPTION WHEN insufficient_privilege THEN
    v_denied := true;
  END;
  IF NOT v_denied THEN
    RAISE EXCEPTION 'Lakeview user unexpectedly accessed Greenhill learners';
  END IF;
END
$tenant_isolation$;

SELECT set_config('request.jwt.claim.sub', '99999992-2222-4222-8222-222222222222', true);
SELECT set_config('request.jwt.claims', '{"sub":"99999992-2222-4222-8222-222222222222","role":"authenticated","aal":"aal1"}', true);
SELECT set_config('app.requested_school_id', current_setting('test.greenhill_id'), true);
SELECT set_config('request.headers',
  jsonb_build_object('x-school-id',current_setting('test.greenhill_id'))::text, true);

DO $tenant_isolation_reverse$
DECLARE
  v_lakeview uuid;
  v_greenhill uuid;
  v_school_count integer;
  v_student_count integer;
  v_denied boolean := false;
BEGIN
  v_lakeview := current_setting('test.lakeview_id')::uuid;
  v_greenhill := current_setting('test.greenhill_id')::uuid;

  SELECT count(*) INTO v_school_count
  FROM app_private.list_demo_schools_for_current_user();
  IF v_school_count <> 1 THEN
    RAISE EXCEPTION 'Greenhill user expected one visible school, received %', v_school_count;
  END IF;

  SELECT count(*) INTO v_student_count
  FROM app_private.list_demo_students_for_current_user(v_greenhill, NULL, 3, 0);
  IF v_student_count <> 3 THEN
    RAISE EXCEPTION 'Greenhill user expected three learners, received %', v_student_count;
  END IF;

  BEGIN
    PERFORM 1
    FROM app_private.list_demo_students_for_current_user(v_lakeview, NULL, 3, 0);
  EXCEPTION WHEN insufficient_privilege THEN
    v_denied := true;
  END;
  IF NOT v_denied THEN
    RAISE EXCEPTION 'Greenhill user unexpectedly accessed Lakeview learners';
  END IF;
END
$tenant_isolation_reverse$;

RESET ROLE;
ROLLBACK;
