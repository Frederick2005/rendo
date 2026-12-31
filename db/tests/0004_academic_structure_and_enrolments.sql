-- Disposable PostgreSQL integration test for academic structure and student enrolments.
-- Run after migrations 0001 through 0004 against a clean CI database.
CREATE ROLE rendo_academic_runtime NOLOGIN;
GRANT USAGE ON SCHEMA public, app_private TO rendo_academic_runtime;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA app_private TO rendo_academic_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.schools, public.student_id_settings, public.student_id_counters, public.students,
  public.student_status_events, public.academic_years, public.academic_terms, public.class_levels,
  public.classes, public.streams, public.subjects, public.class_subjects,
  public.student_enrolments, public.student_enrolment_events, public.student_enrolment_placement_events
TO rendo_academic_runtime;

INSERT INTO public.schools (id, slug, name)
VALUES ('55000000-0000-4000-8000-000000000055', 'academic-test-school', 'Academic Test School');

BEGIN;
SET LOCAL ROLE rendo_academic_runtime;
SELECT set_config('app.current_school_id', '55000000-0000-4000-8000-000000000055', true);
SELECT set_config('app.current_user_id', '', true);
DO $$
DECLARE
  v_student uuid;
  v_second_student uuid;
  v_year uuid;
  v_class uuid;
  v_stream_one uuid;
  v_stream_two uuid;
  v_enrolment uuid;
  v_capacity_blocked boolean := false;
  v_transfer_events integer;
  v_status_events integer;
  v_history_immutable boolean := false;
BEGIN
  INSERT INTO public.students (school_id, first_name, last_name, status, admission_date)
  VALUES ('55000000-0000-4000-8000-000000000055', 'Amina', 'Nambasa', 'enrolled', DATE '2027-01-01')
  RETURNING id INTO v_student;
  INSERT INTO public.students (school_id, first_name, last_name, status, admission_date)
  VALUES ('55000000-0000-4000-8000-000000000055', 'Brian', 'Ochieng', 'enrolled', DATE '2027-01-01')
  RETURNING id INTO v_second_student;

  INSERT INTO public.academic_years (school_id, name, start_date, end_date, status)
  VALUES ('55000000-0000-4000-8000-000000000055', '2027', DATE '2027-01-01', DATE '2027-12-31', 'active')
  RETURNING id INTO v_year;

  INSERT INTO public.academic_terms (school_id, academic_year_id, term_number, name, start_date, end_date)
  VALUES ('55000000-0000-4000-8000-000000000055', v_year, 1, 'Term I', DATE '2027-01-01', DATE '2027-04-30');

  INSERT INTO public.class_levels (school_id, code, name)
  VALUES ('55000000-0000-4000-8000-000000000055', 'S1', 'Senior 1');
  INSERT INTO public.classes (school_id, class_level_id, code, name)
  SELECT '55000000-0000-4000-8000-000000000055', id, 'S1-N', 'Senior 1 North'
  FROM public.class_levels WHERE school_id = '55000000-0000-4000-8000-000000000055'
  RETURNING id INTO v_class;

  INSERT INTO public.streams (school_id, class_id, code, name, capacity)
  VALUES ('55000000-0000-4000-8000-000000000055', v_class, 'NORTH', 'North', 1)
  RETURNING id INTO v_stream_one;
  INSERT INTO public.streams (school_id, class_id, code, name, capacity)
  VALUES ('55000000-0000-4000-8000-000000000055', v_class, 'EAST', 'East', 1)
  RETURNING id INTO v_stream_two;

  INSERT INTO public.student_enrolments (school_id, student_id, academic_year_id, class_id, stream_id, status, start_date)
  VALUES ('55000000-0000-4000-8000-000000000055', v_student, v_year, v_class, v_stream_one, 'active', DATE '2027-02-01')
  RETURNING id INTO v_enrolment;

  BEGIN
    INSERT INTO public.student_enrolments (school_id, student_id, academic_year_id, class_id, stream_id, status, start_date)
    VALUES ('55000000-0000-4000-8000-000000000055', v_second_student, v_year, v_class, v_stream_one, 'active', DATE '2027-02-01');
  EXCEPTION WHEN raise_exception THEN v_capacity_blocked := true;
  END;
  IF NOT v_capacity_blocked THEN RAISE EXCEPTION 'Stream capacity was exceeded'; END IF;

  UPDATE public.student_enrolments
  SET stream_id = v_stream_two, placement_reason = 'Approved class transfer'
  WHERE id = v_enrolment;
  UPDATE public.student_enrolments
  SET status = 'withdrawn', end_date = DATE '2027-10-01', status_reason = 'Family relocation'
  WHERE id = v_enrolment;

  SELECT count(*) INTO v_transfer_events FROM public.student_enrolment_placement_events WHERE enrolment_id = v_enrolment;
  SELECT count(*) INTO v_status_events FROM public.student_enrolment_events WHERE enrolment_id = v_enrolment;
  IF v_transfer_events <> 1 THEN RAISE EXCEPTION 'Expected one immutable placement history event'; END IF;
  IF v_status_events <> 2 THEN RAISE EXCEPTION 'Expected initial and withdrawal status history'; END IF;

  BEGIN
    UPDATE public.student_enrolment_events SET reason = 'tampered' WHERE enrolment_id = v_enrolment;
  EXCEPTION WHEN raise_exception THEN v_history_immutable := true;
  END;
  IF NOT v_history_immutable THEN RAISE EXCEPTION 'Student enrolment history was mutable'; END IF;

  BEGIN
    INSERT INTO public.academic_terms (school_id, academic_year_id, term_number, name, start_date, end_date)
    VALUES ('55000000-0000-4000-8000-000000000055', v_year, 2, 'Invalid term', DATE '2026-12-01', DATE '2027-02-01');
    RAISE EXCEPTION 'Term outside academic year unexpectedly succeeded';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM = 'Term outside academic year unexpectedly succeeded' THEN RAISE; END IF;
  END;
END;
$$;
ROLLBACK;
