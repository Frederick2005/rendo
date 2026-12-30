-- Disposable PostgreSQL integration test for migration 0002.
-- Run after 0001_tenant_isolation.sql against an empty disposable database.
CREATE ROLE rendo_student_runtime NOLOGIN;
GRANT USAGE ON SCHEMA public, app_private TO rendo_student_runtime;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA app_private TO rendo_student_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.schools, public.student_id_settings, public.student_id_counters,
  public.students, public.guardians, public.student_guardians,
  public.student_status_events
TO rendo_student_runtime;

INSERT INTO public.schools (id, slug, name)
VALUES
  ('11000000-0000-4000-8000-000000000011', 'greenhill-college', 'Greenhill College'),
  ('22000000-0000-4000-8000-000000000022', 'lakeview-school', 'Lakeview School');

BEGIN;
SET LOCAL ROLE rendo_student_runtime;
SELECT set_config('app.current_school_id', '11000000-0000-4000-8000-000000000011', true);
SELECT set_config('app.current_user_id', '', true);

DO $$
DECLARE
  first_number text;
  second_number text;
  visible_students integer;
  identity_is_immutable boolean := false;
BEGIN
  INSERT INTO public.students (school_id, first_name, last_name, status, admission_date)
  VALUES ('11000000-0000-4000-8000-000000000011', 'Amina', 'Nambasa', 'enrolled', DATE '2027-02-01')
  RETURNING student_number INTO first_number;

  INSERT INTO public.students (school_id, first_name, last_name, status, admission_date)
  VALUES ('11000000-0000-4000-8000-000000000011', 'Brian', 'Ochieng', 'enrolled', DATE '2027-02-01')
  RETURNING student_number INTO second_number;

  IF first_number <> 'GREENHILLC-2027-00001' OR second_number <> 'GREENHILLC-2027-00002' THEN
    RAISE EXCEPTION 'Unexpected student ID sequence: %, %', first_number, second_number;
  END IF;

  SELECT count(*) INTO visible_students FROM public.students;
  IF visible_students <> 2 THEN
    RAISE EXCEPTION 'Expected two tenant students, got %', visible_students;
  END IF;

  BEGIN
    INSERT INTO public.students (school_id, first_name, last_name, status, admission_date)
    VALUES ('22000000-0000-4000-8000-000000000022', 'Other', 'School', 'enrolled', DATE '2027-02-01');
    RAISE EXCEPTION 'Cross-school student insert unexpectedly succeeded';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;

  BEGIN
    UPDATE public.students SET student_number = 'TAMPERED-00001'
    WHERE student_number = first_number;
  EXCEPTION WHEN raise_exception THEN
    identity_is_immutable := true;
  END;
  IF NOT identity_is_immutable THEN
    RAISE EXCEPTION 'Generated student number was mutable';
  END IF;

  IF (SELECT count(*) FROM public.student_status_events) <> 2 THEN
    RAISE EXCEPTION 'Expected initial student status events to be recorded';
  END IF;
END;
$$;
ROLLBACK;
