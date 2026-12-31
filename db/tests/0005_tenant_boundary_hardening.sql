-- Disposable PostgreSQL integration test for migration 0005.
-- Run after migrations 0001 through 0005 against a clean CI database.
CREATE ROLE rendo_boundary_runtime NOLOGIN;
GRANT USAGE ON SCHEMA public, app_private TO rendo_boundary_runtime;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA app_private TO rendo_boundary_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO rendo_boundary_runtime;

INSERT INTO public.schools (id, slug, name) VALUES
  ('77000000-0000-4000-8000-000000000077', 'boundary-a-test', 'Boundary A'),
  ('88000000-0000-4000-8000-000000000088', 'boundary-b-test', 'Boundary B');
INSERT INTO public.users (id, display_name, email) VALUES
  ('77000000-0000-4000-8000-0000000000a1', 'Boundary A User', 'boundary-a@example.invalid'),
  ('88000000-0000-4000-8000-0000000000b1', 'Boundary B User', 'boundary-b@example.invalid');
INSERT INTO public.user_auth_identities (user_id, provider_key, provider_subject) VALUES
  ('88000000-0000-4000-8000-0000000000b1', 'test', 'boundary-b');
INSERT INTO public.school_memberships (school_id, user_id) VALUES
  ('77000000-0000-4000-8000-000000000077', '77000000-0000-4000-8000-0000000000a1'),
  ('88000000-0000-4000-8000-000000000088', '88000000-0000-4000-8000-0000000000b1');
INSERT INTO public.outbox_events (id, school_id, event_key, event_version, aggregate_type, aggregate_id, payload)
VALUES ('88000000-0000-4000-8000-0000000000e1', '88000000-0000-4000-8000-000000000088', 'test.event', 1, 'test', '1', '{}');

BEGIN;
SET LOCAL ROLE rendo_boundary_runtime;
SELECT set_config('app.current_school_id', '77000000-0000-4000-8000-000000000077', true);
SELECT set_config('app.current_user_id', '77000000-0000-4000-8000-0000000000a1', true);
DO $$
DECLARE
  v_count integer;
  v_blocked boolean := false;
BEGIN
  SELECT count(*) INTO v_count FROM public.users;
  IF v_count <> 1 THEN RAISE EXCEPTION 'A school can see % users, expected 1', v_count; END IF;
  SELECT count(*) INTO v_count FROM public.user_auth_identities;
  IF v_count <> 0 THEN RAISE EXCEPTION 'Another person''s sign-in identity is visible'; END IF;

  BEGIN
    INSERT INTO public.processed_events (consumer_key, event_id, school_id)
    VALUES ('test', '88000000-0000-4000-8000-0000000000e1', '77000000-0000-4000-8000-000000000077');
  EXCEPTION WHEN foreign_key_violation THEN v_blocked := true;
  END;
  IF NOT v_blocked THEN RAISE EXCEPTION 'Processed another school''s event'; END IF;

  INSERT INTO public.students (school_id, first_name, last_name)
  VALUES ('77000000-0000-4000-8000-000000000077', 'Test', 'Learner');
  v_blocked := false;
  BEGIN
    UPDATE public.student_status_events SET reason = 'tampered';
  EXCEPTION WHEN raise_exception THEN v_blocked := true;
  END;
  IF NOT v_blocked THEN RAISE EXCEPTION 'Student status history was editable'; END IF;

  PERFORM set_config('app.current_school_id', '', true);
  PERFORM set_config('app.current_user_id', '', true);
  SELECT count(*) INTO v_count FROM public.users;
  IF v_count <> 0 THEN RAISE EXCEPTION 'Users visible without any context'; END IF;
END;
$$;
ROLLBACK;
