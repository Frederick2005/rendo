-- Phase 1a adversarial security integration tests.
-- Run after all migrations and the guarded synthetic seed on a disposable local database.
-- The transaction rolls back all Auth test users, memberships, invitations and requests.
BEGIN;

DO $setup$
DECLARE
  v_school_a uuid;
  v_school_b uuid;
  v_user_a uuid := '11111111-1111-4111-8111-111111111111';
  v_user_b uuid := '22222222-2222-4222-8222-222222222222';
  v_user_c uuid := '33333333-3333-4333-8333-333333333333';
  v_user_d uuid := '44444444-4444-4444-8444-444444444444';
  v_user_e uuid := '55555555-5555-4555-8555-555555555555';
  v_profile_a uuid;
  v_profile_b uuid;
  v_owner_role uuid;
  v_teacher_role_a uuid;
  v_teacher_role_b uuid;
  v_membership_a uuid;
  v_membership_b uuid;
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

  INSERT INTO public.roles (school_id, role_key, name, is_system_role)
  VALUES
    (v_school_a, 'owner', 'Security Test Owner', true),
    (v_school_a, 'teacher', 'Security Test Teacher', true),
    (v_school_b, 'teacher', 'Security Test Teacher', true);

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

  INSERT INTO public.membership_roles (school_id, membership_id, role_id)
  VALUES (v_school_a, v_membership_a, v_owner_role),
         (v_school_b, v_membership_b, v_teacher_role_b);

  -- The test platform admin is provisioned directly by the database owner,
  -- using two distinct operator identities. Application users cannot do this.
  INSERT INTO public.platform_admins (auth_user_id, created_by_auth_user_id, approved_by_auth_user_id)
  VALUES (v_user_b, v_user_d, v_user_e);

  PERFORM set_config('test.profile_a', v_profile_a::text, true);
  PERFORM set_config('test.school_a', v_school_a::text, true);
  PERFORM set_config('test.school_b', v_school_b::text, true);
  PERFORM set_config('test.user_a', v_user_a::text, true);
  PERFORM set_config('test.user_b', v_user_b::text, true);
  PERFORM set_config('test.user_c', v_user_c::text, true);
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
RESET ROLE;

-- Anonymous clients cannot read school data.
SET LOCAL ROLE anon;
DO $anon_tests$
DECLARE
  v_failed boolean := false;
BEGIN
  BEGIN
    PERFORM id FROM public.schools LIMIT 1;
  EXCEPTION WHEN insufficient_privilege THEN v_failed := true;
  END;
  IF NOT v_failed THEN RAISE EXCEPTION 'Anonymous school read unexpectedly succeeded'; END IF;
END
$anon_tests$;
RESET ROLE;

-- Server-only commands: owner MFA is fail-closed, phone invitations bind to the
-- exact verified phone, invitation tokens are single-use, and school approval
-- requires a separately provisioned platform admin with AAL2 + two factors.
SET LOCAL ROLE rendo_server_login;
SET LOCAL ROLE rendo_runtime;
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

  IF has_column_privilege('authenticated', 'public.users', 'email', 'SELECT') THEN
    RAISE EXCEPTION 'authenticated can read public.users.email';
  END IF;
END
$catalog_audit$;

ROLLBACK;
