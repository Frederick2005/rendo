-- Disposable PostgreSQL integration test for student identity cards.
-- Run after migrations 0001, 0002 and 0003 on a clean CI database.
CREATE ROLE rendo_card_runtime NOLOGIN;
GRANT USAGE ON SCHEMA public, app_private TO rendo_card_runtime;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA app_private TO rendo_card_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.schools, public.student_id_settings, public.student_id_counters, public.students,
  public.student_status_events, public.student_card_templates, public.student_card_issues, public.student_card_events
TO rendo_card_runtime;

INSERT INTO public.schools (id, slug, name)
VALUES ('33000000-0000-4000-8000-000000000033', 'card-test-school', 'Card Test School');

BEGIN;
SET LOCAL ROLE rendo_card_runtime;
SELECT set_config('app.current_school_id', '33000000-0000-4000-8000-000000000033', true);
SELECT set_config('app.current_user_id', '', true);
DO $$
DECLARE
  v_student uuid;
  v_template uuid;
  v_issue uuid;
  v_other_school_count integer;
  v_immutable boolean := false;
  v_event_immutable boolean := false;
BEGIN
  INSERT INTO public.students (school_id, first_name, last_name, status, admission_date)
  VALUES ('33000000-0000-4000-8000-000000000033', 'Test', 'Learner', 'enrolled', DATE '2027-01-01')
  RETURNING id INTO v_student;

  INSERT INTO public.student_card_templates (
    school_id, name, width_mm, height_mm, orientation, status, template_data
  ) VALUES (
    '33000000-0000-4000-8000-000000000033', 'Standard', 85.6, 54, 'landscape', 'active',
    '{"fields":["schoolName","studentName","studentNumber","qrCode"],"sides":["front","back"]}'::jsonb
  ) RETURNING id INTO v_template;

  INSERT INTO public.student_card_issues (
    school_id, student_id, template_id, template_version, render_snapshot, verification_token_hash, issued_by
  ) VALUES (
    '33000000-0000-4000-8000-000000000033', v_student, v_template, 1,
    '{"studentName":"Test Learner","studentNumber":"CARDTEST-2027-00001"}'::jsonb,
    decode(repeat('a1', 32), 'hex'), gen_random_uuid()
  ) RETURNING id INTO v_issue;

  INSERT INTO public.student_card_events (school_id, issue_id, action, reason)
  VALUES ('33000000-0000-4000-8000-000000000033', v_issue, 'issued', 'Initial card issue');

  SELECT count(*) INTO v_other_school_count FROM public.student_card_issues
  WHERE school_id = '33000000-0000-4000-8000-000000000033';
  IF v_other_school_count <> 1 THEN RAISE EXCEPTION 'Expected one visible issued card'; END IF;

  BEGIN
    UPDATE public.student_card_issues SET render_snapshot = '{"studentName":"tampered"}'::jsonb WHERE id = v_issue;
  EXCEPTION WHEN raise_exception THEN v_immutable := true;
  END;
  IF NOT v_immutable THEN RAISE EXCEPTION 'Issued card snapshot unexpectedly mutable'; END IF;

  BEGIN
    UPDATE public.student_card_events SET reason = 'tampered' WHERE issue_id = v_issue;
  EXCEPTION WHEN raise_exception THEN v_event_immutable := true;
  END;
  IF NOT v_event_immutable THEN RAISE EXCEPTION 'Student card event unexpectedly mutable'; END IF;

  BEGIN
    INSERT INTO public.student_card_issues (
      school_id, student_id, template_id, template_version, render_snapshot, verification_token_hash, issued_by
    ) VALUES (
      '33000000-0000-4000-8000-000000000033', v_student, v_template, 1,
      '{"studentName":"duplicate"}'::jsonb, decode(repeat('b2', 32), 'hex'), gen_random_uuid()
    );
    RAISE EXCEPTION 'Second active card for same learner unexpectedly succeeded';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;

  BEGIN
    INSERT INTO public.student_card_issues (
      school_id, student_id, template_id, template_version, render_snapshot, verification_token_hash, issued_by
    ) VALUES (
      '44000000-0000-4000-8000-000000000044', v_student, v_template, 1,
      '{}'::jsonb, decode(repeat('c3', 32), 'hex'), gen_random_uuid()
    );
    RAISE EXCEPTION 'Cross-school card issue unexpectedly succeeded';
  EXCEPTION WHEN insufficient_privilege OR foreign_key_violation THEN NULL;
  END;
END;
$$;
ROLLBACK;
