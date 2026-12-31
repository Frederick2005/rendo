-- Academic years, terms, class structure and dated student enrolments.
-- PostgreSQL 16+. Apply after 0003_student_id_cards.sql.
BEGIN;

CREATE TABLE public.academic_years (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE RESTRICT,
  name text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 80),
  start_date date NOT NULL,
  end_date date NOT NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'closed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, school_id),
  UNIQUE (school_id, name),
  CHECK (end_date > start_date)
);
CREATE UNIQUE INDEX academic_years_one_active_uq ON public.academic_years (school_id) WHERE status = 'active';

CREATE TABLE public.academic_terms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL,
  academic_year_id uuid NOT NULL,
  term_number smallint NOT NULL CHECK (term_number BETWEEN 1 AND 4),
  name text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 80),
  start_date date NOT NULL,
  end_date date NOT NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'closed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, school_id),
  UNIQUE (school_id, academic_year_id, term_number),
  FOREIGN KEY (academic_year_id, school_id) REFERENCES public.academic_years(id, school_id) ON DELETE RESTRICT,
  CHECK (end_date > start_date)
);
CREATE INDEX academic_terms_year_dates_idx ON public.academic_terms (school_id, academic_year_id, start_date);
CREATE UNIQUE INDEX academic_terms_one_active_uq ON public.academic_terms (school_id, academic_year_id) WHERE status = 'active';

CREATE OR REPLACE FUNCTION app_private.validate_academic_term_dates()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  v_start date;
  v_end date;
BEGIN
  SELECT start_date, end_date INTO v_start, v_end
  FROM public.academic_years
  WHERE id = NEW.academic_year_id AND school_id = NEW.school_id;
  IF NOT FOUND OR NEW.start_date < v_start OR NEW.end_date > v_end THEN
    RAISE EXCEPTION 'academic term dates must fall within the parent academic year';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER academic_terms_validate_dates
  BEFORE INSERT OR UPDATE OF academic_year_id, school_id, start_date, end_date
  ON public.academic_terms FOR EACH ROW
  EXECUTE FUNCTION app_private.validate_academic_term_dates();

CREATE TABLE public.class_levels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE RESTRICT,
  code text NOT NULL CHECK (code ~ '^[A-Z0-9][A-Z0-9_-]{1,19}$'),
  name text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 100),
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, school_id),
  UNIQUE (school_id, code),
  UNIQUE (school_id, name)
);

CREATE TABLE public.classes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL,
  class_level_id uuid NOT NULL,
  code text NOT NULL CHECK (code ~ '^[A-Z0-9][A-Z0-9_-]{1,19}$'),
  name text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 100),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, school_id),
  UNIQUE (school_id, code),
  UNIQUE (school_id, name),
  FOREIGN KEY (class_level_id, school_id) REFERENCES public.class_levels(id, school_id) ON DELETE RESTRICT
);
CREATE INDEX classes_level_idx ON public.classes (school_id, class_level_id, is_active);

CREATE TABLE public.streams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL,
  class_id uuid NOT NULL,
  code text NOT NULL CHECK (code ~ '^[A-Z0-9][A-Z0-9_-]{1,19}$'),
  name text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 100),
  capacity integer CHECK (capacity IS NULL OR capacity BETWEEN 1 AND 5000),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, class_id, school_id),
  UNIQUE (school_id, class_id, code),
  UNIQUE (school_id, class_id, name),
  FOREIGN KEY (class_id, school_id) REFERENCES public.classes(id, school_id) ON DELETE RESTRICT
);
CREATE INDEX streams_class_idx ON public.streams (school_id, class_id, is_active);

CREATE TABLE public.subjects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE RESTRICT,
  code text NOT NULL CHECK (code ~ '^[A-Z0-9][A-Z0-9_-]{1,19}$'),
  name text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 100),
  subject_type text NOT NULL DEFAULT 'core' CHECK (subject_type IN ('core', 'elective', 'vocational', 'co_curricular')),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, school_id),
  UNIQUE (school_id, code),
  UNIQUE (school_id, name)
);

CREATE TABLE public.class_subjects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL,
  class_id uuid NOT NULL,
  subject_id uuid NOT NULL,
  academic_year_id uuid NOT NULL,
  is_compulsory boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (class_id, school_id) REFERENCES public.classes(id, school_id) ON DELETE RESTRICT,
  FOREIGN KEY (subject_id, school_id) REFERENCES public.subjects(id, school_id) ON DELETE RESTRICT,
  FOREIGN KEY (academic_year_id, school_id) REFERENCES public.academic_years(id, school_id) ON DELETE RESTRICT,
  UNIQUE (school_id, class_id, subject_id, academic_year_id)
);
CREATE INDEX class_subjects_year_idx ON public.class_subjects (school_id, academic_year_id, class_id);

CREATE TABLE public.student_enrolments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL,
  student_id uuid NOT NULL,
  academic_year_id uuid NOT NULL,
  class_id uuid NOT NULL,
  stream_id uuid,
  roll_number text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'completed', 'withdrawn')),
  start_date date NOT NULL,
  end_date date,
  status_reason text,
  placement_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  UNIQUE (id, school_id),
  UNIQUE (student_id, academic_year_id),
  FOREIGN KEY (student_id, school_id) REFERENCES public.students(id, school_id) ON DELETE RESTRICT,
  FOREIGN KEY (academic_year_id, school_id) REFERENCES public.academic_years(id, school_id) ON DELETE RESTRICT,
  FOREIGN KEY (class_id, school_id) REFERENCES public.classes(id, school_id) ON DELETE RESTRICT,
  FOREIGN KEY (stream_id, class_id, school_id) REFERENCES public.streams(id, class_id, school_id) ON DELETE RESTRICT,
  CHECK (roll_number IS NULL OR length(trim(roll_number)) BETWEEN 1 AND 30),
  CHECK (end_date IS NULL OR end_date >= start_date),
  CHECK ((status IN ('pending', 'active') AND end_date IS NULL) OR (status IN ('completed', 'withdrawn') AND end_date IS NOT NULL)),
  CHECK (status_reason IS NULL OR length(trim(status_reason)) BETWEEN 5 AND 500),
  CHECK (placement_reason IS NULL OR length(trim(placement_reason)) BETWEEN 5 AND 500)
);
CREATE UNIQUE INDEX student_enrolments_roll_number_uq
  ON public.student_enrolments (school_id, academic_year_id, class_id, COALESCE(stream_id, '00000000-0000-0000-0000-000000000000'::uuid), lower(trim(roll_number)))
  WHERE roll_number IS NOT NULL;
CREATE INDEX student_enrolments_class_idx ON public.student_enrolments (school_id, academic_year_id, class_id, stream_id, status);
CREATE INDEX student_enrolments_student_history_idx ON public.student_enrolments (school_id, student_id, academic_year_id);

CREATE TABLE public.student_enrolment_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL,
  enrolment_id uuid NOT NULL,
  from_status text CHECK (from_status IS NULL OR from_status IN ('pending', 'active', 'completed', 'withdrawn')),
  to_status text NOT NULL CHECK (to_status IN ('pending', 'active', 'completed', 'withdrawn')),
  reason text,
  actor_user_id uuid,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (enrolment_id, school_id) REFERENCES public.student_enrolments(id, school_id) ON DELETE RESTRICT,
  CHECK (reason IS NULL OR length(trim(reason)) BETWEEN 5 AND 500)
);
CREATE INDEX student_enrolment_events_history_idx ON public.student_enrolment_events (school_id, enrolment_id, occurred_at DESC);

CREATE TABLE public.student_enrolment_placement_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), school_id uuid NOT NULL, enrolment_id uuid NOT NULL,
  from_class_id uuid NOT NULL, from_stream_id uuid, to_class_id uuid NOT NULL, to_stream_id uuid,
  reason text NOT NULL CHECK (length(trim(reason)) BETWEEN 5 AND 500), actor_user_id uuid,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (enrolment_id, school_id) REFERENCES public.student_enrolments(id, school_id) ON DELETE RESTRICT,
  FOREIGN KEY (from_class_id, school_id) REFERENCES public.classes(id, school_id) ON DELETE RESTRICT,
  FOREIGN KEY (to_class_id, school_id) REFERENCES public.classes(id, school_id) ON DELETE RESTRICT,
  FOREIGN KEY (from_stream_id, from_class_id, school_id) REFERENCES public.streams(id, class_id, school_id) ON DELETE RESTRICT,
  FOREIGN KEY (to_stream_id, to_class_id, school_id) REFERENCES public.streams(id, class_id, school_id) ON DELETE RESTRICT
);
CREATE INDEX student_enrolment_placement_history_idx ON public.student_enrolment_placement_events (school_id, enrolment_id, occurred_at DESC);

CREATE OR REPLACE FUNCTION app_private.validate_student_enrolment()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER
SET search_path = pg_catalog, public, app_private AS $$
DECLARE
  v_student_status text;
  v_year_status text;
  v_class_active boolean;
  v_capacity integer;
  v_occupied bigint;
BEGIN
  IF NEW.school_id IS DISTINCT FROM app_private.current_school_id() THEN
    RAISE EXCEPTION 'student enrolment requires the active school context' USING ERRCODE = '42501';
  END IF;
  SELECT status INTO v_student_status FROM public.students
  WHERE id = NEW.student_id AND school_id = NEW.school_id;
  IF (NEW.status = 'pending' AND v_student_status NOT IN ('admitted', 'enrolled'))
     OR (NEW.status = 'active' AND v_student_status IS DISTINCT FROM 'enrolled')
     OR (NEW.status IN ('completed', 'withdrawn') AND v_student_status NOT IN ('enrolled', 'withdrawn', 'graduated')) THEN
    RAISE EXCEPTION 'student lifecycle status is not eligible for this academic enrolment state';
  END IF;
  SELECT status INTO v_year_status FROM public.academic_years
  WHERE id = NEW.academic_year_id AND school_id = NEW.school_id;
  IF v_year_status IS NULL OR (NEW.status IN ('pending', 'active') AND v_year_status NOT IN ('draft', 'active')) OR (NEW.status = 'active' AND v_year_status <> 'active') THEN
    RAISE EXCEPTION 'active student enrolments require an active academic year';
  END IF;
  SELECT is_active INTO v_class_active FROM public.classes
  WHERE id = NEW.class_id AND school_id = NEW.school_id;
  IF v_class_active IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'student enrolment requires an active class';
  END IF;
  IF NEW.stream_id IS NOT NULL THEN
    SELECT capacity INTO v_capacity FROM public.streams
    WHERE id = NEW.stream_id AND class_id = NEW.class_id AND school_id = NEW.school_id
    FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'selected stream does not belong to the selected class'; END IF;
    IF v_capacity IS NOT NULL AND NEW.status = 'active' THEN
      SELECT count(*) INTO v_occupied FROM public.student_enrolments
      WHERE school_id = NEW.school_id AND stream_id = NEW.stream_id AND status = 'active'
        AND id IS DISTINCT FROM NEW.id;
      IF v_occupied >= v_capacity THEN RAISE EXCEPTION 'selected stream has reached its enrolment capacity'; END IF;
    END IF;
  END IF;
  IF TG_OP = 'UPDATE' AND (NEW.school_id IS DISTINCT FROM OLD.school_id OR NEW.student_id IS DISTINCT FROM OLD.student_id OR NEW.academic_year_id IS DISTINCT FROM OLD.academic_year_id) THEN
    RAISE EXCEPTION 'student, school and academic year identity of an enrolment are immutable';
  END IF;
  IF TG_OP = 'UPDATE' AND (NEW.class_id IS DISTINCT FROM OLD.class_id OR NEW.stream_id IS DISTINCT FROM OLD.stream_id)
     AND (NEW.placement_reason IS NULL OR length(trim(NEW.placement_reason)) < 5 OR NEW.placement_reason IS NOT DISTINCT FROM OLD.placement_reason) THEN
    RAISE EXCEPTION 'a reason of at least five characters is required for a class or stream transfer';
  END IF;
  IF TG_OP = 'UPDATE' AND NEW.status IS DISTINCT FROM OLD.status THEN
    IF NOT (
      (OLD.status = 'pending' AND NEW.status IN ('active', 'withdrawn'))
      OR (OLD.status = 'active' AND NEW.status IN ('completed', 'withdrawn'))
      OR (OLD.status = 'withdrawn' AND NEW.status = 'active')
    ) THEN RAISE EXCEPTION 'invalid student enrolment status transition'; END IF;
    IF NEW.status = 'withdrawn' AND (NEW.status_reason IS NULL OR length(trim(NEW.status_reason)) < 5 OR NEW.status_reason IS NOT DISTINCT FROM OLD.status_reason) THEN
      RAISE EXCEPTION 'a fresh reason is required when withdrawing an enrolment';
    END IF;
    IF OLD.status = 'withdrawn' AND NEW.status = 'active' AND (NEW.status_reason IS NULL OR length(trim(NEW.status_reason)) < 5 OR NEW.status_reason IS NOT DISTINCT FROM OLD.status_reason) THEN
      RAISE EXCEPTION 'a fresh reason is required when reactivating an enrolment';
    END IF;
  END IF;
  IF NEW.status = 'withdrawn' AND (NEW.status_reason IS NULL OR length(trim(NEW.status_reason)) < 5) THEN
    RAISE EXCEPTION 'a reason of at least five characters is required for withdrawal';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER student_enrolments_validate
  BEFORE INSERT OR UPDATE ON public.student_enrolments
  FOR EACH ROW EXECUTE FUNCTION app_private.validate_student_enrolment();

CREATE OR REPLACE FUNCTION app_private.record_student_enrolment_status()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.student_enrolment_events (school_id, enrolment_id, from_status, to_status, reason, actor_user_id)
    VALUES (NEW.school_id, NEW.id, NULL, NEW.status, NEW.status_reason, app_private.current_user_id());
  ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO public.student_enrolment_events (school_id, enrolment_id, from_status, to_status, reason, actor_user_id)
    VALUES (NEW.school_id, NEW.id, OLD.status, NEW.status, NEW.status_reason, app_private.current_user_id());
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER student_enrolments_status_history
  AFTER INSERT OR UPDATE OF status ON public.student_enrolments
  FOR EACH ROW EXECUTE FUNCTION app_private.record_student_enrolment_status();

CREATE OR REPLACE FUNCTION app_private.record_student_enrolment_placement()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.class_id IS DISTINCT FROM OLD.class_id OR NEW.stream_id IS DISTINCT FROM OLD.stream_id THEN
    INSERT INTO public.student_enrolment_placement_events (
      school_id, enrolment_id, from_class_id, from_stream_id, to_class_id, to_stream_id, reason, actor_user_id
    ) VALUES (
      NEW.school_id, NEW.id, OLD.class_id, OLD.stream_id, NEW.class_id, NEW.stream_id,
      NEW.placement_reason, app_private.current_user_id()
    );
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER student_enrolments_placement_history
  AFTER UPDATE OF class_id, stream_id ON public.student_enrolments
  FOR EACH ROW EXECUTE FUNCTION app_private.record_student_enrolment_placement();

CREATE OR REPLACE FUNCTION app_private.reject_academic_history_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'academic enrolment history is append-only';
END;
$$;
CREATE TRIGGER student_enrolment_events_append_only
  BEFORE UPDATE OR DELETE ON public.student_enrolment_events
  FOR EACH ROW EXECUTE FUNCTION app_private.reject_academic_history_mutation();
CREATE TRIGGER student_enrolment_placement_events_append_only
  BEFORE UPDATE OR DELETE ON public.student_enrolment_placement_events
  FOR EACH ROW EXECUTE FUNCTION app_private.reject_academic_history_mutation();

DO $$
DECLARE
  table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'academic_years', 'academic_terms', 'class_levels', 'classes', 'streams',
    'subjects', 'class_subjects', 'student_enrolments', 'student_enrolment_events', 'student_enrolment_placement_events'
  ]
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', table_name);
    EXECUTE format('CREATE POLICY tenant_isolation ON public.%I USING (school_id = app_private.current_school_id()) WITH CHECK (school_id = app_private.current_school_id())', table_name);
  END LOOP;
END
$$;

INSERT INTO public.permission_catalog (permission_key, description) VALUES
  ('academics.years.manage', 'Create and manage academic years'),
  ('academics.terms.manage', 'Create and manage academic terms'),
  ('academics.classes.manage', 'Manage class levels, classes and streams'),
  ('academics.subjects.manage', 'Manage subjects and class subject offerings'),
  ('students.enrolments.read', 'View academic-year student enrolments'),
  ('students.enrolments.manage', 'Create, transfer and update student enrolments'),
  ('students.progression.manage', 'Promote learners between academic years')
ON CONFLICT (permission_key) DO NOTHING;

COMMIT;
