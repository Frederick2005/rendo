-- Phase 1a adversarial security integration tests.
-- Run after all migrations and the guarded synthetic seed on a disposable local database.
-- The transaction rolls back all Auth test users, memberships, invitations and requests.
BEGIN;

-- Test-only role membership, scoped to this disposable database run.
GRANT rendo_server_login TO postgres;

DO $demo_seed$
DECLARE
  v_school_count integer;
  v_student_count integer;
  v_enrolment_count integer;
  v_out_of_range_count integer;
BEGIN
  SELECT count(*) INTO v_school_count
  FROM public.schools
  WHERE slug LIKE 'rendo-demo-%';
  IF v_school_count <> 5 THEN
    RAISE EXCEPTION 'Expected five synthetic demo schools, found %', v_school_count;
  END IF;

  SELECT count(*) INTO v_student_count
  FROM public.students st
  JOIN public.schools sc ON sc.id = st.school_id
  WHERE sc.slug LIKE 'rendo-demo-%';
  IF v_student_count <> 5000 THEN
    RAISE EXCEPTION 'Expected 5000 synthetic learners, found %', v_student_count;
  END IF;

  SELECT count(*) INTO v_enrolment_count
  FROM public.student_enrolments e
  JOIN public.schools sc ON sc.id = e.school_id
  WHERE sc.slug LIKE 'rendo-demo-%';
  IF v_enrolment_count <> 5000 THEN
    RAISE EXCEPTION 'Expected 5000 synthetic enrolments, found %', v_enrolment_count;
  END IF;

  SELECT count(*) INTO v_out_of_range_count
  FROM public.schools sc
  WHERE sc.slug LIKE 'rendo-demo-%'
    AND (
      SELECT count(*) FROM public.students st
      WHERE st.school_id = sc.id
    ) NOT BETWEEN 500 AND 1500;
  IF v_out_of_range_count <> 0 THEN
    RAISE EXCEPTION 'Every demo school must contain 500–1500 learners';
  END IF;
END
$demo_seed$;

DO $setup$
DECLARE
  v_school_a uuid;
  v_school_b uuid;
  v_user_a uuid := '11111111-1111-4111-8111-111111111111';
  v_user_b uuid := '22222222-2222-4222-8222-222222222222';
  v_user_c uuid := '33333333-3333-4333-8333-333333333333';
  v_user_d uuid := '44444444-4444-4444-8444-444444444444';
  v_user_e uuid := '55555555-5555-4555-8555-555555555555';
  v_user_f uuid := '66666666-6666-4666-8666-666666666666';
  v_user_g uuid := '77777777-7777-4777-8777-777777777777';
  v_profile_a uuid;
  v_profile_b uuid;
  v_owner_role uuid;
  v_teacher_role_a uuid;
  v_teacher_role_b uuid;
  v_membership_a uuid;
  v_membership_b uuid;
  v_failed boolean;
BEGIN
  SELECT id INTO v_school_a FROM public.schools WHERE slug = 'rendo-demo-lakeview';
  SELECT id INTO v_school_b FROM public.schools WHERE slug = 'rendo-demo-greenhill';
  IF v_school_a IS NULL OR v_school_b IS NULL THEN
    RAISE EXCEPTION 'five-school synthetic seed must be present before security tests';
  END IF;

  INSERT INTO auth.users (
    id, aud, role, email, email_confirmed_at, phone, phone_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at
  ) VALUES
    (v_user_a, 'authenticated', 'authenticated', 'security-a@rendo.invalid', now(), NULL, NULL,
     '{"provider":"email","providers":["email"]}'::jsonb, '{"role":"platform_admin","school_id":"forged"}'::jsonb, now(), now()),
    (v_user_b, 'authenticated', 'authenticated', 'security-b@rendo.invalid', now(), NULL, NULL,
     '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now()),
    (v_user_c, 'authenticated', 'authenticated', NULL, NULL, '+256700000003', now(),
     '{"provider":"phone","providers":["phone"]}'::jsonb, '{}'::jsonb, now(), now()),
    (v_user_d, 'authenticated', 'authenticated', 'security-d@rendo.invalid', now(), NULL, NULL,
     '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now()),
    (v_user_e, 'authenticated', 'authenticated', 'security-e@rendo.invalid', now(), NULL, NULL,
     '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now()),
    (v_user_f, 'authenticated', 'authenticated', 'security-f@rendo.invalid', now(), NULL, NULL,
     '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now()),
    (v_user_g, 'authenticated', 'authenticated', 'security-g@rendo.invalid', now(), NULL, NULL,
     '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now());

  SELECT id INTO v_profile_a FROM public.users WHERE auth_user_id = v_user_a;
  SELECT id INTO v_profile_b FROM public.users WHERE auth_user_id = v_user_b;
  IF v_profile_a IS NULL OR v_profile_b IS NULL THEN
    RAISE EXCEPTION 'Auth user trigger did not create the Rendo profile';
  END IF;
  IF EXISTS (SELECT 1 FROM public.users WHERE auth_user_id = v_user_a AND (email IS NOT NULL OR phone_e164 IS NOT NULL OR display_name IS NOT NULL)) THEN
    RAISE EXCEPTION 'Auth profile trigger copied unapproved profile metadata';
  END IF;
  IF EXISTS (SELECT 1 FROM public.school_memberships WHERE user_id = v_profile_a)
     OR EXISTS (SELECT 1 FROM public.platform_admins WHERE auth_user_id = v_user_a) THEN
    RAISE EXCEPTION 'Auth signup metadata created a membership or platform administrator';
  END IF;

  -- A bootstrap grant must have three distinct Auth identities: target,
  -- independent creator and independent approver.
  v_failed := false;
  BEGIN
    INSERT INTO public.platform_admins (
      auth_user_id, created_by_auth_user_id, approved_by_auth_user_id
    ) VALUES (v_user_a, v_user_d, v_user_d);
  EXCEPTION WHEN check_violation THEN
    v_failed := true;
  END;
  IF NOT v_failed THEN
    RAISE EXCEPTION 'Platform admin bootstrap accepted the same creator and approver';
  END IF;

  v_failed := false;
  BEGIN
    INSERT INTO public.platform_admins (
      auth_user_id, created_by_auth_user_id, approved_by_auth_user_id
    ) VALUES (v_user_a, v_user_a, v_user_e);
  EXCEPTION WHEN check_violation THEN
    v_failed := true;
  END;
  IF NOT v_failed THEN
    RAISE EXCEPTION 'Platform admin bootstrap accepted the target as its own creator';
  END IF;

  v_failed := false;
  BEGIN
    INSERT INTO public.platform_admins (
      auth_user_id, created_by_auth_user_id, approved_by_auth_user_id
    ) VALUES (v_user_a, v_user_d, v_user_a);
  EXCEPTION WHEN check_violation THEN
    v_failed := true;
  END;
  IF NOT v_failed THEN
    RAISE EXCEPTION 'Platform admin bootstrap accepted the target as its own approver';
  END IF;

  INSERT INTO public.roles (school_id, role_key, name, is_system_role)
  VALUES
    (v_school_a, 'owner', 'Security Test Owner', true),
    (v_school_a, 'teacher', 'Security Test Teacher', true),
    (v_school_b, 'teacher', 'Security Test Teacher', true),
    (v_school_a, 'limited', 'Security Test Limited', true);

  SELECT id INTO v_owner_role FROM public.roles WHERE school_id = v_school_a AND role_key = 'owner';
  SELECT id INTO v_teacher_role_a FROM public.roles WHERE school_id = v_school_a AND role_key = 'teacher';
  SELECT id INTO v_teacher_role_b FROM public.roles WHERE school_id = v_school_b AND role_key = 'teacher';

  INSERT INTO public.role_permissions (school_id, role_id, permission_key)
  VALUES
    (v_school_a, v_owner_role, 'students.read'),
    (v_school_a, v_owner_role, 'memberships.manage'),
    (v_school_a, v_owner_role, 'roles.manage'),
    (v_school_a, v_teacher_role_a, 'students.read'),
    (v_school_b, v_teacher_role_b, 'students.read');

  INSERT INTO public.school_memberships (school_id, user_id, status, joined_at)
  VALUES (v_school_a, v_profile_a, 'active', now()) RETURNING id INTO v_membership_a;
  INSERT INTO public.school_memberships (school_id, user_id, status, joined_at)
  VALUES (v_school_b, v_profile_b, 'active', now()) RETURNING id INTO v_membership_b;
  INSERT INTO public.school_memberships (school_id, user_id, status, joined_at)
  SELECT v_school_a, id, 'active', now() FROM public.users WHERE auth_user_id = v_user_f;

  INSERT INTO public.membership_roles (school_id, membership_id, role_id)
  VALUES (v_school_a, v_membership_a, v_owner_role),
         (v_school_b, v_membership_b, v_teacher_role_b);
  INSERT INTO public.membership_roles (school_id, membership_id, role_id)
  SELECT v_school_a, m.id, r.id
  FROM public.school_memberships m
  JOIN public.users u ON u.id = m.user_id
  JOIN public.roles r ON r.school_id = m.school_id AND r.role_key = 'limited'
  WHERE m.school_id = v_school_a AND u.auth_user_id = v_user_f;

  -- The test platform admin is provisioned directly by the database owner,
  -- using two distinct operator identities. Application users cannot do this.
  INSERT INTO public.platform_admins (
    auth_user_id, created_by_auth_user_id, approved_by_auth_user_id, admin_role, status
  ) VALUES
    (v_user_b, v_user_d, v_user_g, 'platform_admin', 'active'),
    (v_user_g, v_user_b, v_user_d, 'platform_admin', 'active');

  PERFORM set_config('test.profile_a', v_profile_a::text, true);
  PERFORM set_config('test.school_a', v_school_a::text, true);
  PERFORM set_config('test.school_b', v_school_b::text, true);
  PERFORM set_config('test.user_a', v_user_a::text, true);
  PERFORM set_config('test.user_b', v_user_b::text, true);
  PERFORM set_config('test.user_c', v_user_c::text, true);
  PERFORM set_config('test.user_d', v_user_d::text, true);
  PERFORM set_config('test.user_e', v_user_e::text, true);
  PERFORM set_config('test.user_f', v_user_f::text, true);
  PERFORM set_config('test.user_g', v_user_g::text, true);
  PERFORM set_config('test.token_one', 'RendoFakeInvitationToken-20270101-001', true);
  PERFORM set_config('test.token_two', 'RendoFakeInvitationToken-20270101-002', true);
  PERFORM set_config('test.token_hash_one', encode(extensions.digest(convert_to('RendoFakeInvitationToken-20270101-001','UTF8'),'sha256'),'hex'), true);
  PERFORM set_config('test.token_hash_two', encode(extensions.digest(convert_to('RendoFakeInvitationToken-20270101-002','UTF8'),'sha256'),'hex'), true);
END
$setup$;

-- Authenticated can read only the selected school where it has permission.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', current_setting('test.user_a'), true);
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', current_setting('test.user_a'), 'role', 'authenticated', 'aal', 'aal1')::text, true);
SELECT set_config('app.requested_school_id', current_setting('test.school_a'), true);
SELECT set_config('request.headers', jsonb_build_object('x-school-id', current_setting('test.school_a'))::text, true);

DO $authenticated_tests$
DECLARE
  v_school_a uuid := current_setting('test.school_a')::uuid;
  v_school_b uuid := current_setting('test.school_b')::uuid;
  v_count integer;
  v_failed boolean;
BEGIN
  SELECT count(*) INTO v_count FROM public.students WHERE school_id = v_school_a;
  IF v_count <> 500 THEN RAISE EXCEPTION 'School A expected 500 visible students, got %', v_count; END IF;

  PERFORM set_config('app.requested_school_id', v_school_b::text, true);
  PERFORM set_config('request.headers', jsonb_build_object('x-school-id', v_school_b)::text, true);
  SELECT count(*) INTO v_count FROM public.students WHERE school_id = v_school_b;
  IF v_count <> 0 THEN RAISE EXCEPTION 'Cross-school read leaked % School B students', v_count; END IF;
  SELECT count(*) INTO v_count FROM public.schools WHERE id = v_school_b;
  IF v_count <> 0 THEN RAISE EXCEPTION 'Cross-school school profile read leaked'; END IF;

  v_failed := false;
  BEGIN
    INSERT INTO public.students (school_id, first_name, last_name, status, admission_date)
    VALUES (v_school_a, 'Unauthorised', 'Insert', 'enrolled', DATE '2027-01-01');
  EXCEPTION WHEN insufficient_privilege THEN v_failed := true;
  END;
  IF NOT v_failed THEN RAISE EXCEPTION 'Authenticated direct INSERT unexpectedly succeeded'; END IF;

  v_failed := false;
  BEGIN
    UPDATE public.students SET last_name = 'Tampered'
    WHERE id = (SELECT id FROM public.students WHERE school_id = v_school_a LIMIT 1);
  EXCEPTION WHEN insufficient_privilege THEN v_failed := true;
  END;
  IF NOT v_failed THEN RAISE EXCEPTION 'Authenticated direct UPDATE unexpectedly succeeded'; END IF;

  v_failed := false;
  BEGIN
    DELETE FROM public.students WHERE school_id = v_school_a;
  EXCEPTION WHEN insufficient_privilege THEN v_failed := true;
  END;
  IF NOT v_failed THEN RAISE EXCEPTION 'Authenticated direct DELETE unexpectedly succeeded'; END IF;

  v_failed := false;
  BEGIN
    INSERT INTO public.students (school_id, first_name, last_name, status, admission_date)
    VALUES (v_school_b, 'Unauthorised', 'Cross Tenant', 'enrolled', DATE '2027-01-01');
  EXCEPTION WHEN insufficient_privilege THEN v_failed := true;
  END;
  IF NOT v_failed THEN RAISE EXCEPTION 'Authenticated cross-tenant INSERT unexpectedly succeeded'; END IF;

  v_failed := false;
  BEGIN
    UPDATE public.students SET last_name = 'Tampered'
    WHERE id = (SELECT id FROM public.students WHERE school_id = v_school_b LIMIT 1);
  EXCEPTION WHEN insufficient_privilege THEN v_failed := true;
  END;
  IF NOT v_failed THEN RAISE EXCEPTION 'Authenticated cross-tenant UPDATE unexpectedly succeeded'; END IF;

  v_failed := false;
  BEGIN
    DELETE FROM public.students WHERE school_id = v_school_b;
  EXCEPTION WHEN insufficient_privilege THEN v_failed := true;
  END;
  IF NOT v_failed THEN RAISE EXCEPTION 'Authenticated cross-tenant DELETE unexpectedly succeeded'; END IF;

  v_failed := false;
  BEGIN
    PERFORM email FROM public.users LIMIT 1;
  EXCEPTION WHEN insufficient_privilege THEN v_failed := true;
  END;
  IF NOT v_failed THEN RAISE EXCEPTION 'Authenticated direct access to user email unexpectedly succeeded'; END IF;

  v_failed := false;
  BEGIN
    PERFORM id FROM public.school_invitations LIMIT 1;
  EXCEPTION WHEN insufficient_privilege THEN v_failed := true;
  END;
  IF NOT v_failed THEN RAISE EXCEPTION 'Authenticated direct invitation read unexpectedly succeeded'; END IF;


  v_failed := false;
  BEGIN
    PERFORM auth_user_id FROM public.platform_admins LIMIT 1;
  EXCEPTION WHEN insufficient_privilege THEN v_failed := true;
  END;
  IF NOT v_failed THEN RAISE EXCEPTION 'Authenticated direct platform-admin read unexpectedly succeeded'; END IF;

  v_failed := false;
  BEGIN
    PERFORM user_id FROM public.user_mfa_security_state LIMIT 1;
  EXCEPTION WHEN insufficient_privilege THEN v_failed := true;
  END;
  IF NOT v_failed THEN RAISE EXCEPTION 'Authenticated direct MFA-state read unexpectedly succeeded'; END IF;

  v_failed := false;
  BEGIN
    PERFORM id FROM public.platform_audit_events LIMIT 1;
  EXCEPTION WHEN insufficient_privilege THEN v_failed := true;
  END;
  IF NOT v_failed THEN RAISE EXCEPTION 'Authenticated direct platform-audit read unexpectedly succeeded'; END IF;

  v_failed := false;
  BEGIN
    PERFORM id FROM public.audit_events LIMIT 1;
  EXCEPTION WHEN insufficient_privilege THEN v_failed := true;
  END;
  IF NOT v_failed THEN RAISE EXCEPTION 'Authenticated direct school-audit read unexpectedly succeeded'; END IF;

  v_failed := false;
  BEGIN
    PERFORM id FROM public.user_auth_identities LIMIT 1;
  EXCEPTION WHEN insufficient_privilege THEN v_failed := true;
  END;
  IF NOT v_failed THEN RAISE EXCEPTION 'Authenticated direct identity read unexpectedly succeeded'; END IF;

  v_failed := false;
  BEGIN
    PERFORM permission_key FROM public.permission_catalog LIMIT 1;
  EXCEPTION WHEN insufficient_privilege THEN v_failed := true;
  END;
  IF NOT v_failed THEN RAISE EXCEPTION 'Authenticated direct permission-catalog read unexpectedly succeeded'; END IF;

  v_failed := false;
  BEGIN
    PERFORM module_key FROM public.module_catalog LIMIT 1;
  EXCEPTION WHEN insufficient_privilege THEN v_failed := true;
  END;
  IF NOT v_failed THEN RAISE EXCEPTION 'Authenticated direct module-catalog read unexpectedly succeeded'; END IF;

  v_failed := false;
  BEGIN
    PERFORM id FROM public.school_creation_requests LIMIT 1;
  EXCEPTION WHEN insufficient_privilege THEN v_failed := true;
  END;
  IF NOT v_failed THEN RAISE EXCEPTION 'Authenticated direct school-request read unexpectedly succeeded'; END IF;

  v_failed := false;
  BEGIN
    PERFORM id FROM public.outbox_events LIMIT 1;
  EXCEPTION WHEN insufficient_privilege THEN v_failed := true;
  END;
  IF NOT v_failed THEN RAISE EXCEPTION 'Authenticated direct outbox read unexpectedly succeeded'; END IF;

  v_failed := false;
  BEGIN
    PERFORM email FROM public.users LIMIT 1;
  EXCEPTION WHEN insufficient_privilege THEN v_failed := true;
  END;
  IF NOT v_failed THEN RAISE EXCEPTION 'Authenticated direct user-email read unexpectedly succeeded'; END IF;

  v_failed := false;
  BEGIN
    PERFORM app_private.request_school_creation('not-allowed-school','Not Allowed');
  EXCEPTION WHEN insufficient_privilege THEN v_failed := true;
  END;
  IF NOT v_failed THEN RAISE EXCEPTION 'Authenticated direct private command execution unexpectedly succeeded'; END IF;

  IF app_private.requires_aal2() THEN
    RAISE EXCEPTION 'AAL1 session was incorrectly treated as AAL2';
  END IF;
  IF app_private.current_rendo_user_id() IS NULL THEN
    RAISE EXCEPTION 'Verified JWT subject did not resolve to a Rendo profile';
  END IF;
END
$authenticated_tests$;

-- A second tenant member can read only their own school; a member with no
-- students.read permission cannot read the same records.
SELECT set_config('request.jwt.claim.sub', current_setting('test.user_b'), true);
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', current_setting('test.user_b'), 'role', 'authenticated', 'aal', 'aal1')::text, true);
SELECT set_config('app.requested_school_id', current_setting('test.school_b'), true);
SELECT set_config('request.headers', jsonb_build_object('x-school-id', current_setting('test.school_b'))::text, true);
DO $second_tenant_tests$
DECLARE
  v_school_a uuid := current_setting('test.school_a')::uuid;
  v_school_b uuid := current_setting('test.school_b')::uuid;
  v_count integer;
BEGIN
  SELECT count(*) INTO v_count FROM public.students WHERE school_id = v_school_b;
  IF v_count <> 750 THEN RAISE EXCEPTION 'School B expected 750 visible students, got %', v_count; END IF;
  PERFORM set_config('app.requested_school_id', v_school_a::text, true);
  PERFORM set_config('request.headers', jsonb_build_object('x-school-id', v_school_a)::text, true);
  SELECT count(*) INTO v_count FROM public.students WHERE school_id = v_school_a;
  IF v_count <> 0 THEN RAISE EXCEPTION 'School B user read % School A students', v_count; END IF;

  PERFORM set_config('request.jwt.claim.sub', current_setting('test.user_f'), true);
  PERFORM set_config('request.jwt.claims', jsonb_build_object('sub', current_setting('test.user_f'), 'role', 'authenticated', 'aal', 'aal1')::text, true);
  PERFORM set_config('app.requested_school_id', v_school_a::text, true);
  PERFORM set_config('request.headers', jsonb_build_object('x-school-id', v_school_a)::text, true);
  SELECT count(*) INTO v_count FROM public.students WHERE school_id = v_school_a;
  IF v_count <> 0 THEN RAISE EXCEPTION 'Wrong-role user read % School A students', v_count; END IF;
END
$second_tenant_tests$;
RESET ROLE;

-- Anonymous clients can read only the explicitly synthetic demo dataset.
-- They cannot read private settings or mutate any school table.
SET LOCAL ROLE anon;
DO $anon_tests$
DECLARE
  v_count integer;
  v_plan text;
  v_failed boolean := false;
BEGIN
  SELECT count(*) INTO v_count FROM public.schools;
  IF v_count <> 5 THEN RAISE EXCEPTION 'Anonymous role expected exactly five demo schools, got %', v_count; END IF;

  SELECT count(*) INTO v_count FROM public.students;
  IF v_count <> 5000 THEN RAISE EXCEPTION 'Anonymous role expected 5,000 synthetic learners, got %', v_count; END IF;

  SELECT count(*) INTO v_count
  FROM public.rendo_demo_modules(current_setting('test.school_a')::uuid);
  IF v_count <> 13 THEN
    RAISE EXCEPTION 'Anonymous role expected 13 database-backed demo modules, got %', v_count;
  END IF;

  SELECT plan_key INTO v_plan
  FROM public.rendo_demo_subscription(current_setting('test.school_a')::uuid);
  IF v_plan IS DISTINCT FROM 'demo' THEN
    RAISE EXCEPTION 'Anonymous demo subscription preview returned an unexpected plan';
  END IF;

  SELECT count(*) INTO v_count
  FROM public.rendo_demo_modules('00000000-0000-0000-0000-000000000000'::uuid);
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'Anonymous demo module RPC exposed a non-demo school';
  END IF;

  BEGIN
    PERFORM school_id FROM public.school_settings LIMIT 1;
  EXCEPTION WHEN insufficient_privilege THEN v_failed := true;
  END;
  IF NOT v_failed THEN RAISE EXCEPTION 'Anonymous private school_settings read unexpectedly succeeded'; END IF;

  v_failed := false;
  BEGIN
    INSERT INTO public.students (school_id, first_name, last_name, status, admission_date)
    VALUES (current_setting('test.school_a')::uuid, 'Anonymous', 'Write', 'enrolled', DATE '2027-01-01');
  EXCEPTION WHEN insufficient_privilege THEN v_failed := true;
  END;
  IF NOT v_failed THEN RAISE EXCEPTION 'Anonymous direct student INSERT unexpectedly succeeded'; END IF;
END
$anon_tests$;
RESET ROLE;

-- Server-only commands: owner MFA is fail-closed, phone invitations bind to the
-- exact verified phone, invitation tokens are single-use, and school approval
-- requires a separately provisioned platform admin with AAL2 + two factors.
SET LOCAL ROLE rendo_server_login;
SET LOCAL ROLE rendo_runtime;

-- The requester cannot approve their own platform-owner elevation.
SELECT set_config('request.jwt.claim.sub', current_setting('test.user_b'), true);
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', current_setting('test.user_b'), 'role', 'authenticated', 'aal', 'aal2')::text, true);
SELECT app_private.record_mfa_factor_attestation(2::smallint);
SELECT set_config(
  'test.owner_bootstrap_request_id',
  app_private.request_platform_owner_bootstrap(
    current_setting('test.user_d')::uuid,
    'Bootstrap the initial platform owner for the Rendo test environment.'
  )::text,
  true
);
DO $phase1b_owner_self_approval$
DECLARE
  v_failed boolean := false;
BEGIN
  BEGIN
    PERFORM app_private.approve_platform_owner_bootstrap(
      current_setting('test.owner_bootstrap_request_id')::uuid
    );
  EXCEPTION WHEN insufficient_privilege THEN
    v_failed := true;
  END;
  IF NOT v_failed THEN
    RAISE EXCEPTION 'Platform owner requester unexpectedly approved their own request';
  END IF;
END
$phase1b_owner_self_approval$;

SELECT set_config('request.jwt.claim.sub', current_setting('test.user_g'), true);
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', current_setting('test.user_g'), 'role', 'authenticated', 'aal', 'aal2')::text, true);
SELECT app_private.record_mfa_factor_attestation(2::smallint);
SELECT app_private.approve_platform_owner_bootstrap(
  current_setting('test.owner_bootstrap_request_id')::uuid
);

SELECT set_config('request.jwt.claim.sub', current_setting('test.user_a'), true);
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', current_setting('test.user_a'), 'role', 'authenticated', 'aal', 'aal1')::text, true);
SELECT set_config('app.requested_school_id', current_setting('test.school_a'), true);
SELECT set_config('request.headers', jsonb_build_object('x-school-id', current_setting('test.school_a'))::text, true);

DO $command_tests$
DECLARE
  v_school_a uuid := current_setting('test.school_a')::uuid;
  v_invitation_one uuid;
  v_invitation_two uuid;
  v_request_id uuid;
  v_school_created uuid;
  v_accepted_membership uuid;
  v_failed boolean;
  v_token_one text := current_setting('test.token_one');
  v_token_two text := current_setting('test.token_two');
BEGIN
  v_failed := false;
  BEGIN
    PERFORM app_private.create_school_invitation(
      v_school_a, 'phone', '+256700000003', 'teacher',
      decode(current_setting('test.token_hash_one'),'hex'), now() + interval '1 day'
    );
  EXCEPTION WHEN insufficient_privilege THEN v_failed := true;
  END;
  IF NOT v_failed THEN RAISE EXCEPTION 'Owner invitation unexpectedly succeeded at AAL1'; END IF;

  -- A valid owner cannot act on another school's tenant boundary.
  PERFORM set_config('app.requested_school_id', current_setting('test.school_b'), true);
  PERFORM set_config('request.headers', jsonb_build_object('x-school-id', current_setting('test.school_b'))::text, true);
  v_failed := false;
  BEGIN
    PERFORM app_private.create_school_invitation(
      current_setting('test.school_b')::uuid, 'phone', '+256700000009', 'teacher',
      decode(current_setting('test.token_hash_one'),'hex'), now() + interval '1 day'
    );
  EXCEPTION WHEN insufficient_privilege THEN v_failed := true;
  END;
  IF NOT v_failed THEN RAISE EXCEPTION 'Server command crossed tenant boundary'; END IF;

  PERFORM set_config('app.requested_school_id', v_school_a::text, true);
  PERFORM set_config('request.headers', jsonb_build_object('x-school-id', v_school_a)::text, true);
  PERFORM set_config('request.jwt.claims', jsonb_build_object('sub', current_setting('test.user_a'), 'role', 'authenticated', 'aal', 'aal2')::text, true);
  v_failed := false;
  BEGIN
    PERFORM app_private.create_school_invitation(
      v_school_a, 'phone', '+256700000003', 'teacher',
      decode(current_setting('test.token_hash_one'),'hex'), now() + interval '1 day'
    );
  EXCEPTION WHEN insufficient_privilege THEN v_failed := true;
  END;
  IF NOT v_failed THEN RAISE EXCEPTION 'Owner invitation unexpectedly succeeded without two-factor attestation'; END IF;

  PERFORM app_private.record_mfa_factor_attestation(2::smallint);
  v_invitation_one := app_private.create_school_invitation(
    v_school_a, 'phone', '+256700000003', 'teacher',
    decode(current_setting('test.token_hash_one'),'hex'), now() + interval '1 day'
  );
  v_invitation_two := app_private.create_school_invitation(
    v_school_a, 'phone', '+256700000004', 'teacher',
    decode(current_setting('test.token_hash_two'),'hex'), now() + interval '1 day'
  );

  -- The phone claim is transaction-local and supplied only after the server has
  -- verified the Auth user. A different phone must not accept this invitation.
  PERFORM set_config('request.jwt.claim.sub', current_setting('test.user_c'), true);
  PERFORM set_config('request.jwt.claims', jsonb_build_object('sub', current_setting('test.user_c'), 'role', 'authenticated', 'aal', 'aal1')::text, true);
  PERFORM set_config('app.verified_phone', '+256700000003', true);
  PERFORM set_config('app.auth_phone_verified', 'true', true);

  v_failed := false;
  BEGIN
    PERFORM app_private.accept_school_invitation(v_invitation_two, v_token_two);
  EXCEPTION WHEN insufficient_privilege THEN v_failed := true;
  END;
  IF NOT v_failed THEN RAISE EXCEPTION 'Invitation for a different phone number was accepted'; END IF;

  v_accepted_membership := app_private.accept_school_invitation(v_invitation_one, v_token_one);
  PERFORM set_config('test.accepted_membership', v_accepted_membership::text, true);
  PERFORM set_config('test.invitation_one', v_invitation_one::text, true);

  v_failed := false;
  BEGIN
    PERFORM app_private.accept_school_invitation(v_invitation_one, v_token_one);
  EXCEPTION WHEN insufficient_privilege THEN v_failed := true;
  END;
  IF NOT v_failed THEN RAISE EXCEPTION 'Invitation replay unexpectedly succeeded'; END IF;

  -- A school request is created by a verified user; only the separately
  -- bootstrapped platform admin can approve it.
  PERFORM set_config('request.jwt.claim.sub', current_setting('test.user_a'), true);
  PERFORM set_config('request.jwt.claims', jsonb_build_object('sub', current_setting('test.user_a'), 'role', 'authenticated', 'aal', 'aal2')::text, true);
  PERFORM set_config('app.auth_email_verified', 'true', true);
  PERFORM set_config('app.verified_email', 'security-a@rendo.invalid', true);
  v_request_id := app_private.request_school_creation('rendo-security-approval-test', 'Rendo Security Approval Test', 'Wakiso');
  PERFORM set_config('test.request_id', v_request_id::text, true);

  PERFORM set_config('request.jwt.claim.sub', current_setting('test.user_b'), true);
  PERFORM set_config('request.jwt.claims', jsonb_build_object('sub', current_setting('test.user_b'), 'role', 'authenticated', 'aal', 'aal2')::text, true);
  PERFORM set_config('app.requested_school_id', '', true);
  PERFORM app_private.record_mfa_factor_attestation(2::smallint);
  v_school_created := app_private.approve_school_creation(v_request_id);
  PERFORM set_config('test.school_created', v_school_created::text, true);
END
$command_tests$;
RESET ROLE;

DO $post_command_checks$
DECLARE
  v_school_created uuid := current_setting('test.school_created')::uuid;
  v_school_a uuid := current_setting('test.school_a')::uuid;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.school_memberships
    WHERE id = current_setting('test.accepted_membership')::uuid
      AND school_id = v_school_a AND status = 'active'
  ) THEN
    RAISE EXCEPTION 'Phone invitation did not create the expected active membership';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.school_invitations
    WHERE id = current_setting('test.invitation_one')::uuid AND status = 'accepted'
      AND token_hash = extensions.digest(convert_to(current_setting('test.token_one'),'UTF8'),'sha256')
  ) THEN
    RAISE EXCEPTION 'Invitation acceptance was not persisted as a one-time hashed token';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.schools
    WHERE id = v_school_created AND slug = 'rendo-security-approval-test' AND status = 'active'
  ) THEN
    RAISE EXCEPTION 'Platform admin approval did not provision the school';
  END IF;
  IF NOT EXISTS (
    SELECT 1
    FROM public.school_memberships m
    JOIN public.membership_roles mr ON mr.membership_id = m.id AND mr.school_id = m.school_id
    JOIN public.roles r ON r.id = mr.role_id AND r.school_id = mr.school_id
    WHERE m.school_id = v_school_created
      AND m.user_id = current_setting('test.profile_a')::uuid
      AND r.role_key = 'owner' AND m.status = 'active'
  ) THEN
    RAISE EXCEPTION 'Approved school did not receive its initial owner membership';
  END IF;
END
$post_command_checks$;

-- Phase 1b: subscription entitlements, module dependency checks, time-limited
-- support access and platform-owner-approved full exports.
DO $phase1b_setup$
DECLARE
  v_school_created uuid := current_setting('test.school_created')::uuid;
  v_demo_plan_id uuid;
BEGIN
  INSERT INTO public.platform_admins (
    auth_user_id, created_by_auth_user_id, approved_by_auth_user_id, admin_role
  ) VALUES
    (current_setting('test.user_e')::uuid, current_setting('test.user_b')::uuid,
     current_setting('test.user_d')::uuid, 'support'),
    (current_setting('test.user_f')::uuid, current_setting('test.user_b')::uuid,
     current_setting('test.user_e')::uuid, 'platform_admin');

  INSERT INTO public.subscription_plans (
    plan_key, name, description, currency_code, amount_minor,
    billing_interval, trial_days, grace_days, read_only_days, is_active
  ) VALUES (
    'billing-test', 'Billing Test', 'Transactional test plan only.', 'UGX', 10000,
    'monthly', 0, 14, 14, true
  ) ON CONFLICT (plan_key) DO NOTHING;

  SELECT id INTO v_demo_plan_id FROM public.subscription_plans WHERE plan_key = 'billing-test';
  INSERT INTO public.subscription_plan_modules (plan_id, module_key, enabled)
  SELECT v_demo_plan_id, module_key, true FROM public.module_catalog
  ON CONFLICT (plan_id, module_key) DO NOTHING;

  UPDATE public.school_subscriptions
  SET plan_id = v_demo_plan_id,
      status = 'active',
      current_period_start = now(),
      current_period_end = now() + interval '1 year',
      grace_ends_at = now() + interval '1 year 14 days',
      read_only_until = now() + interval '1 year 28 days'
  WHERE school_id = v_school_created;

  PERFORM set_config('app.requested_school_id', v_school_created::text, true);
  PERFORM set_config('request.headers', jsonb_build_object('x-school-id', v_school_created)::text, true);
  INSERT INTO public.students (
    school_id, first_name, last_name, date_of_birth, sex, status, admission_date, admission_number
  )
  SELECT
    v_school_created, 'Support', 'Test ' || g,
    DATE '2010-01-01', 'female', 'enrolled', DATE '2027-01-01',
    'SUPPORT-' || lpad(g::text, 3, '0')
  FROM generate_series(1, 10) AS g;
END
$phase1b_setup$;

SET LOCAL ROLE rendo_server_login;
SET LOCAL ROLE rendo_runtime;
SELECT set_config('request.jwt.claim.sub', current_setting('test.user_a'), true);
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', current_setting('test.user_a'), 'role', 'authenticated', 'aal', 'aal2')::text, true);
SELECT set_config('app.requested_school_id', current_setting('test.school_created'), true);
SELECT set_config('request.headers', jsonb_build_object('x-school-id', current_setting('test.school_created'))::text, true);
SELECT app_private.record_mfa_factor_attestation(2::smallint);

RESET ROLE;
SET LOCAL ROLE authenticated;
DO $phase1b_module_read_tests$
DECLARE
  v_school_id uuid := current_setting('test.school_created')::uuid;
BEGIN
  IF NOT app_private.has_module(v_school_id, 'students') THEN
    RAISE EXCEPTION 'Core student module should be entitled and enabled';
  END IF;
  IF app_private.has_module(v_school_id, 'admissions') THEN
    RAISE EXCEPTION 'Disabled admissions module should not be available';
  END IF;
END
$phase1b_module_read_tests$;

RESET ROLE;
SET LOCAL ROLE rendo_runtime;
DO $phase1b_module_command_tests$
DECLARE
  v_school_id uuid := current_setting('test.school_created')::uuid;
  v_failed boolean := false;
BEGIN
  PERFORM app_private.set_school_module(v_school_id, 'admissions', true);

  BEGIN
    PERFORM app_private.set_school_module(v_school_id, 'students', false);
  EXCEPTION WHEN check_violation THEN
    v_failed := true;
  END;
  IF NOT v_failed THEN
    RAISE EXCEPTION 'A module dependency was disabled while a dependent module remained enabled';
  END IF;

  PERFORM app_private.set_school_module(v_school_id, 'admissions', false);
END
$phase1b_module_command_tests$;

RESET ROLE;
SET LOCAL ROLE authenticated;
DO $phase1b_module_verify_tests$
DECLARE
  v_school_id uuid := current_setting('test.school_created')::uuid;
BEGIN
  IF app_private.has_module(v_school_id, 'admissions') THEN
    RAISE EXCEPTION 'Admissions module did not disable cleanly';
  END IF;
END
$phase1b_module_verify_tests$;

RESET ROLE;
SET LOCAL ROLE rendo_runtime;

-- Subscription invoices and Flutterwave payment state are verified against
-- server-owned invoice amounts. The worker simulation below is local SQL only;
-- no external payment provider or real money is involved.
SELECT set_config(
  'test.invoice_id',
  (SELECT invoice_id::text
   FROM app_private.issue_subscription_invoice(current_setting('test.school_created')::uuid)),
  true
);
SELECT set_config(
  'test.payment_attempt_id',
  attempt_id::text,
  true
),
set_config('test.payment_tx_ref', tx_ref, true)
FROM app_private.create_subscription_payment_attempt(
  current_setting('test.school_created')::uuid,
  current_setting('test.invoice_id')::uuid,
  'rendo-test-tx-001',
  'idempotency-test-001'
);

DO $phase1b_payment_attempt_tests$
DECLARE
  v_existing_id uuid;
  v_existing_tx_ref text;
BEGIN
  SELECT attempt_id, tx_ref
    INTO v_existing_id, v_existing_tx_ref
  FROM app_private.create_subscription_payment_attempt(
    current_setting('test.school_created')::uuid,
    current_setting('test.invoice_id')::uuid,
    'rendo-test-tx-002',
    'idempotency-test-002'
  );
  IF v_existing_id <> current_setting('test.payment_attempt_id')::uuid
     OR v_existing_tx_ref <> current_setting('test.payment_tx_ref') THEN
    RAISE EXCEPTION 'A second open payment attempt was created for the same invoice';
  END IF;
END
$phase1b_payment_attempt_tests$;

SELECT app_private.attach_subscription_checkout(
  current_setting('test.school_created')::uuid,
  current_setting('test.payment_attempt_id')::uuid,
  'https://checkout.flutterwave.com/v3/hosted/pay/test'
);

RESET ROLE;
SET LOCAL ROLE rendo_server_login;
SET LOCAL ROLE rendo_runtime;
SELECT set_config('app.payment_worker', 'true', true);
SELECT set_config('app.payment_provider_verified', 'true', true);
SELECT set_config('app.payment_provider_key', 'flutterwave', true);
SELECT set_config(
  'test.payment_id',
  app_private.mark_subscription_payment_verified(
    current_setting('test.payment_tx_ref'),
    'test-transaction-001',
    'flutterwave:test-transaction-001:charge.completed',
    10000,
    'UGX',
    repeat('b', 64)
  )::text,
  true
);

DO $phase1b_payment_replay_tests$
DECLARE
  v_payment_id uuid;
  v_duplicate_id uuid;
BEGIN
  v_payment_id := current_setting('test.payment_id')::uuid;
  v_duplicate_id := app_private.mark_subscription_payment_verified(
    current_setting('test.payment_tx_ref'),
    'test-transaction-001',
    'flutterwave:test-transaction-001:charge.completed',
    10000,
    'UGX',
    repeat('b', 64)
  );
  IF v_duplicate_id <> v_payment_id THEN
    RAISE EXCEPTION 'Duplicate verified webhook did not return the original payment';
  END IF;

  BEGIN
    PERFORM app_private.mark_subscription_payment_verified(
      current_setting('test.payment_tx_ref'),
      'different-transaction',
      'flutterwave:different-transaction:charge.completed',
      9999,
      'UGX',
      repeat('c', 64)
    );
    RAISE EXCEPTION 'Mismatched replay unexpectedly succeeded';
  EXCEPTION WHEN check_violation THEN
    NULL;
  END;
END
$phase1b_payment_replay_tests$;

RESET ROLE;
DO $phase1b_payment_persisted_tests$
DECLARE
  v_school_id uuid := current_setting('test.school_created')::uuid;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.subscription_invoices
    WHERE id = current_setting('test.invoice_id')::uuid AND status = 'paid'
  ) THEN
    RAISE EXCEPTION 'Verified payment did not mark its invoice paid';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.platform_payment_attempts
    WHERE id = current_setting('test.payment_attempt_id')::uuid AND status = 'successful'
  ) THEN
    RAISE EXCEPTION 'Verified payment did not complete its payment attempt';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.platform_payments
    WHERE id = current_setting('test.payment_id')::uuid
      AND school_id = v_school_id
      AND invoice_id = current_setting('test.invoice_id')::uuid
      AND amount_minor = 10000
      AND currency_code = 'UGX'
  ) THEN
    RAISE EXCEPTION 'Verified payment ledger row is incomplete';
  END IF;
END
$phase1b_payment_persisted_tests$;

-- A terminal provider failure is verified and recorded, then a fresh attempt
-- can be created for the same unpaid invoice.
SET LOCAL ROLE rendo_server_login;
SET LOCAL ROLE rendo_runtime;
SELECT set_config(
  'test.failed_invoice_id',
  (SELECT invoice_id::text
   FROM app_private.issue_subscription_invoice(current_setting('test.school_created')::uuid)),
  true
);
SELECT set_config(
  'test.failed_attempt_id',
  attempt_id::text,
  true
)
FROM app_private.create_subscription_payment_attempt(
  current_setting('test.school_created')::uuid,
  current_setting('test.failed_invoice_id')::uuid,
  'rendo-test-tx-fail-001',
  'idempotency-fail-001'
);
SELECT app_private.attach_subscription_checkout(
  current_setting('test.school_created')::uuid,
  current_setting('test.failed_attempt_id')::uuid,
  'https://checkout.flutterwave.com/v3/hosted/pay/fail-test'
);

RESET ROLE;
SET LOCAL ROLE rendo_server_login;
SET LOCAL ROLE rendo_runtime;
SELECT set_config('app.payment_worker', 'true', true);
SELECT set_config('app.payment_provider_verified', 'true', true);
SELECT set_config('app.payment_provider_key', 'flutterwave', true);
SELECT app_private.mark_subscription_payment_failed(
  'rendo-test-tx-fail-001',
  'test-transaction-failed-001',
  'flutterwave:test-transaction-failed-001:charge.failed',
  'charge.failed',
  repeat('d', 64)
);

RESET ROLE;
SET LOCAL ROLE rendo_server_login;
SET LOCAL ROLE rendo_runtime;
SELECT set_config('app.payment_worker', 'false', true);
SELECT set_config('app.payment_provider_verified', 'false', true);
SELECT set_config('app.payment_provider_key', '', true);
SELECT set_config(
  'test.retry_attempt_id',
  attempt_id::text,
  true
)
FROM app_private.create_subscription_payment_attempt(
  current_setting('test.school_created')::uuid,
  current_setting('test.failed_invoice_id')::uuid,
  'rendo-test-tx-retry-001',
  'idempotency-retry-001'
);

SELECT set_config('app.payment_worker', 'true', true);
DO $phase1b_payment_failure_tests$
DECLARE
  v_failed_status text;
  v_retry_status text;
BEGIN
  IF current_setting('test.retry_attempt_id')::uuid =
     current_setting('test.failed_attempt_id')::uuid THEN
    RAISE EXCEPTION 'Failed payment attempt was incorrectly reused';
  END IF;

  SELECT status INTO v_failed_status
  FROM app_private.get_subscription_payment_attempt_for_verification('rendo-test-tx-fail-001');
  SELECT status INTO v_retry_status
  FROM app_private.get_subscription_payment_attempt_for_verification('rendo-test-tx-retry-001');

  IF v_failed_status IS DISTINCT FROM 'failed' THEN
    RAISE EXCEPTION 'Verified failed payment was not marked failed';
  END IF;
  IF v_retry_status IS DISTINCT FROM 'created' THEN
    RAISE EXCEPTION 'A retry attempt was not created after verified failure';
  END IF;
END
$phase1b_payment_failure_tests$;
SELECT set_config('app.payment_worker', 'false', true);

RESET ROLE;

-- A support user has no standing school membership. The school owner approves
-- a maximum-four-hour read-only grant, and every support read is audited.
SELECT set_config('request.jwt.claim.sub', current_setting('test.user_e'), true);
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', current_setting('test.user_e'), 'role', 'authenticated', 'aal', 'aal2')::text, true);
SELECT app_private.record_mfa_factor_attestation(2::smallint);
SELECT set_config(
  'test.support_request_id',
  app_private.request_support_access(
    current_setting('test.school_created')::uuid,
    'Investigate the demo learner directory issue reported by the school owner.',
    ARRAY['students.read']::text[],
    240::smallint
  )::text,
  true
);

SELECT set_config('request.jwt.claim.sub', current_setting('test.user_a'), true);
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', current_setting('test.user_a'), 'role', 'authenticated', 'aal', 'aal2')::text, true);
SELECT app_private.record_mfa_factor_attestation(2::smallint);
SELECT set_config(
  'test.support_grant_id',
  app_private.approve_support_access(current_setting('test.support_request_id')::uuid)::text,
  true
);

SELECT set_config('request.jwt.claim.sub', current_setting('test.user_e'), true);
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', current_setting('test.user_e'), 'role', 'authenticated', 'aal', 'aal2')::text, true);
DO $phase1b_support_read_tests$
DECLARE
  v_school_id uuid := current_setting('test.school_created')::uuid;
  v_count integer;
BEGIN
  SELECT count(*) INTO v_count
  FROM app_private.support_read_students(v_school_id, '', 10, 0);
  IF v_count <> 10 THEN
    RAISE EXCEPTION 'Approved support grant did not return the requested 10 learner rows';
  END IF;
END
$phase1b_support_read_tests$;

SELECT set_config('request.jwt.claim.sub', current_setting('test.user_a'), true);
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', current_setting('test.user_a'), 'role', 'authenticated', 'aal', 'aal2')::text, true);
SELECT app_private.revoke_support_access(
  current_setting('test.support_grant_id')::uuid,
  'The approved support investigation is complete.'
);

SELECT set_config('request.jwt.claim.sub', current_setting('test.user_e'), true);
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', current_setting('test.user_e'), 'role', 'authenticated', 'aal', 'aal2')::text, true);
DO $phase1b_support_revoke_tests$
DECLARE
  v_failed boolean := false;
BEGIN
  BEGIN
    PERFORM * FROM app_private.support_read_students(
      current_setting('test.school_created')::uuid, '', 10, 0
    );
  EXCEPTION WHEN insufficient_privilege THEN
    v_failed := true;
  END;
  IF NOT v_failed THEN
    RAISE EXCEPTION 'Revoked support grant still permitted a school-data read';
  END IF;
END
$phase1b_support_revoke_tests$;

-- A school owner can request an export even when subscription access is later
-- restricted. Only a platform owner with fresh two-factor attestation can
-- approve, record and release the private export artifact.
SELECT set_config('request.jwt.claim.sub', current_setting('test.user_a'), true);
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', current_setting('test.user_a'), 'role', 'authenticated', 'aal', 'aal2')::text, true);
SELECT set_config('app.requested_school_id', current_setting('test.school_created'), true);
SELECT set_config('request.headers', jsonb_build_object('x-school-id', current_setting('test.school_created'))::text, true);
SELECT set_config(
  'test.export_request_id',
  app_private.request_school_export(
    current_setting('test.school_created')::uuid,
    'Provide a complete copy of the school data for the school owner.'
  )::text,
  true
);

SELECT set_config('request.jwt.claim.sub', current_setting('test.user_d'), true);
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', current_setting('test.user_d'), 'role', 'authenticated', 'aal', 'aal2')::text, true);
SELECT app_private.record_mfa_factor_attestation(2::smallint);
SELECT app_private.approve_school_export(current_setting('test.export_request_id')::uuid);
SELECT set_config(
  'test.export_artifact_id',
  app_private.record_school_export_artifact(
    current_setting('test.export_request_id')::uuid,
    'school-exports/' || current_setting('test.school_created') || '/full-export.zip',
    repeat('a', 64),
    1024,
    'zip',
    now() + interval '7 days'
  )::text,
  true
);
SELECT app_private.release_school_export(current_setting('test.export_request_id')::uuid);
RESET ROLE;

DO $phase1b_persisted_checks$
DECLARE
  v_school_id uuid := current_setting('test.school_created')::uuid;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.school_subscriptions sub
    JOIN public.subscription_plans plan ON plan.id = sub.plan_id
    WHERE sub.school_id = v_school_id AND plan.plan_key = 'billing-test'
      AND sub.status = 'active'
  ) THEN
    RAISE EXCEPTION 'Test school subscription was not retained';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.support_access_events
    WHERE school_id = v_school_id AND event_key = 'support_access.read'
  ) OR NOT EXISTS (
    SELECT 1 FROM public.support_access_events
    WHERE school_id = v_school_id AND event_key = 'support_access.revoked'
  ) THEN
    RAISE EXCEPTION 'Support access read/revocation audit trail is incomplete';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.school_export_requests
    WHERE id = current_setting('test.export_request_id')::uuid
      AND status = 'released'
      AND released_by_auth_user_id = current_setting('test.user_d')::uuid
  ) THEN
    RAISE EXCEPTION 'Full export approval/release state transition did not complete';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.school_export_artifacts
    WHERE id = current_setting('test.export_artifact_id')::uuid
      AND school_id = v_school_id
      AND storage_path LIKE 'school-exports/' || v_school_id::text || '/%'
  ) THEN
    RAISE EXCEPTION 'Full export artifact metadata was not recorded under the private school prefix';
  END IF;
END
$phase1b_persisted_checks$;

-- Platform administrators do not gain standing direct access to school records.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', current_setting('test.user_b'), true);
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', current_setting('test.user_b'), 'role', 'authenticated', 'aal', 'aal2')::text, true);
SELECT set_config('app.requested_school_id', current_setting('test.school_a'), true);
SELECT set_config('request.headers', jsonb_build_object('x-school-id', current_setting('test.school_a'))::text, true);
DO $platform_no_standing_access$
DECLARE
  v_count integer;
BEGIN
  SELECT count(*) INTO v_count FROM public.students
  WHERE school_id = current_setting('test.school_a')::uuid;
  IF v_count <> 0 THEN RAISE EXCEPTION 'Platform admin gained standing school-data access'; END IF;
END
$platform_no_standing_access$;
RESET ROLE;

-- Catalog and grant audit: all public tables have RLS; no authenticated writes;
-- runtime has no direct table access; and only the documented helpers are executable.
DO $catalog_audit$
DECLARE
  v_count integer;
BEGIN
  SELECT count(*) INTO v_count
  FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relkind = 'r' AND NOT c.relrowsecurity;
  IF v_count <> 0 THEN RAISE EXCEPTION '% public tables do not have RLS', v_count; END IF;

  SELECT count(*) INTO v_count
  FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relkind = 'r'
    AND (has_table_privilege('authenticated', c.oid, 'INSERT')
      OR has_table_privilege('authenticated', c.oid, 'UPDATE')
      OR has_table_privilege('authenticated', c.oid, 'DELETE')
      OR has_table_privilege('authenticated', c.oid, 'TRUNCATE'));
  IF v_count <> 0 THEN RAISE EXCEPTION 'authenticated has write privileges on % public tables', v_count; END IF;

  SELECT count(*) INTO v_count
  FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relkind = 'r'
    AND (has_table_privilege('rendo_runtime', c.oid, 'SELECT')
      OR has_table_privilege('rendo_runtime', c.oid, 'INSERT')
      OR has_table_privilege('rendo_runtime', c.oid, 'UPDATE')
      OR has_table_privilege('rendo_runtime', c.oid, 'DELETE'));
  IF v_count <> 0 THEN RAISE EXCEPTION 'rendo_runtime has direct table privileges on % tables', v_count; END IF;

  SELECT count(*) INTO v_count
  FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'app_private'
    AND has_function_privilege('authenticated', p.oid, 'EXECUTE')
    AND p.proname NOT IN (
      'current_rendo_user_id','requested_school_id','is_active_member',
      'has_school_permission','has_module','requires_aal2'
    );
  IF v_count <> 0 THEN RAISE EXCEPTION 'authenticated can execute % unapproved private functions', v_count; END IF;

  SELECT count(*) INTO v_count
  FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relkind = 'r'
    AND has_table_privilege('authenticated', c.oid, 'SELECT')
    AND c.relname NOT IN (
      'schools','school_memberships','roles',
      'role_permissions','membership_roles','school_modules','students','guardians',
      'student_guardians','student_status_events','student_id_settings',
      'student_card_templates','student_card_issues','student_card_events',
      'academic_years','academic_terms','class_levels','classes','streams','subjects',
      'class_subjects','student_enrolments','student_enrolment_events',
      'student_enrolment_placement_events'
    );
  IF v_count <> 0 THEN RAISE EXCEPTION 'authenticated has SELECT grants outside the approved table list'; END IF;

  SELECT count(*) INTO v_count
  FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relkind = 'r'
    AND c.relname IN (
      'student_identity_details','student_medical_records',
      'student_safeguarding_records','platform_support_access_grants',
      'support_access_events','platform_owner_bootstrap_requests'
    )
    AND has_table_privilege('authenticated', c.oid, 'SELECT');
  IF v_count <> 0 THEN RAISE EXCEPTION 'authenticated has direct SELECT on a restricted sensitive/support table'; END IF;

  SELECT count(*) INTO v_count
  FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'app_private'
    AND has_function_privilege('rendo_runtime', p.oid, 'EXECUTE')
    AND p.proname NOT IN (
      'request_school_creation','approve_school_creation','create_school_invitation',
      'accept_school_invitation','change_member_role','record_mfa_factor_attestation',
      'set_school_module','request_school_export','approve_school_export','deny_school_export',
      'record_school_export_artifact','release_school_export','request_support_access',
      'approve_support_access','revoke_support_access','record_support_access_read',
      'support_read_school_summary','support_read_students',
      'request_platform_owner_bootstrap','approve_platform_owner_bootstrap',
      'issue_subscription_invoice','create_subscription_payment_attempt',
      'attach_subscription_checkout','get_subscription_payment_attempt_for_verification',
      'mark_subscription_payment_verified','mark_subscription_payment_failed',
      'get_school_subscription','list_subscription_invoices','get_school_modules',
      'list_support_access_requests','list_school_export_requests',
      'list_pending_school_exports','list_pending_support_access_requests'
    );
  IF v_count <> 0 THEN RAISE EXCEPTION 'rendo_runtime can execute % unapproved private functions', v_count; END IF;

  SELECT count(*) INTO v_count
  FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relkind = 'r'
    AND (has_table_privilege('rendo_function_owner', c.oid, 'INSERT')
      OR has_table_privilege('rendo_function_owner', c.oid, 'UPDATE')
      OR has_table_privilege('rendo_function_owner', c.oid, 'DELETE'))
    AND c.relname NOT IN (
      'school_creation_requests','school_invitations','schools','school_settings',
      'roles','role_permissions','school_modules','school_memberships','membership_roles',
      'audit_events','platform_audit_events','outbox_events','student_id_settings',
      'user_mfa_security_state','school_subscriptions','subscription_invoices',
      'support_access_requests','support_access_grants','school_export_requests',
      'school_export_artifacts','subscription_events','support_access_events','school_export_events',
      'platform_admins','platform_owner_bootstrap_requests',
      'platform_payment_attempts','platform_payment_events','platform_payments'
    );
  IF v_count <> 0 THEN RAISE EXCEPTION 'function owner has write access to % unapproved tables', v_count; END IF;

  SELECT count(*) INTO v_count
  FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'app_private' AND p.prosecdef
    AND NOT EXISTS (
      SELECT 1 FROM unnest(COALESCE(p.proconfig, ARRAY[]::text[])) AS setting
      WHERE setting LIKE 'search_path=%'
    );
  IF v_count <> 0 THEN RAISE EXCEPTION '% SECURITY DEFINER functions lack a pinned search_path', v_count; END IF;

  IF EXISTS (
    SELECT 1 FROM pg_roles
    WHERE rolname IN ('rendo_function_owner','rendo_runtime','rendo_auth_trigger_owner')
      AND (rolcanlogin OR rolbypassrls)
  ) THEN
    RAISE EXCEPTION 'a private owner/runtime role can login or bypass RLS';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_roles
    WHERE rolname = 'rendo_server_login' AND rolcanlogin AND NOT rolbypassrls AND NOT rolinherit
  ) THEN
    RAISE EXCEPTION 'restricted server login role flags are incorrect';
  END IF;

  IF has_column_privilege('authenticated', 'public.users', 'email', 'SELECT') THEN
    RAISE EXCEPTION 'authenticated can read public.users.email';
  END IF;
END
$catalog_audit$;

ROLLBACK;
