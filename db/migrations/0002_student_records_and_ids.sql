-- Rendo student records and school-scoped student number generation.
-- PostgreSQL 16+. Apply after 0001_core_tenant_foundation.sql.
BEGIN;

CREATE TABLE public.student_id_settings (
  school_id uuid PRIMARY KEY REFERENCES public.schools(id) ON DELETE RESTRICT,
  prefix text NOT NULL CHECK (prefix ~ '^[A-Z0-9]{2,10}$'),
  include_year boolean NOT NULL DEFAULT true,
  reset_each_year boolean NOT NULL DEFAULT true,
  sequence_padding smallint NOT NULL DEFAULT 5 CHECK (sequence_padding BETWEEN 3 AND 9),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (NOT reset_each_year OR include_year)
);

-- A short readable prefix is derived once from the school slug. School admins
-- may change it before issuing IDs; already-issued student numbers never change.
INSERT INTO public.student_id_settings (school_id, prefix)
SELECT id, upper(left(regexp_replace(slug, '[^a-zA-Z0-9]', '', 'g'), 10))
FROM public.schools
ON CONFLICT (school_id) DO NOTHING;

CREATE OR REPLACE FUNCTION app_private.initialize_school_student_id_settings()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_prefix text;
BEGIN
  v_prefix := upper(left(regexp_replace(NEW.slug, '[^a-zA-Z0-9]', '', 'g'), 10));
  INSERT INTO public.student_id_settings (school_id, prefix)
  VALUES (NEW.id, v_prefix)
  ON CONFLICT (school_id) DO NOTHING;
  RETURN NEW;
END;
$$;
CREATE TRIGGER schools_initialize_student_id_settings
  AFTER INSERT ON public.schools
  FOR EACH ROW EXECUTE FUNCTION app_private.initialize_school_student_id_settings();

CREATE OR REPLACE FUNCTION app_private.protect_student_id_sequence_policy()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.students WHERE school_id = OLD.school_id)
     AND (
       NEW.include_year IS DISTINCT FROM OLD.include_year
       OR NEW.reset_each_year IS DISTINCT FROM OLD.reset_each_year
     ) THEN
    RAISE EXCEPTION 'year and reset policy cannot change after the first student ID is issued';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER student_id_settings_policy_immutable
  BEFORE UPDATE ON public.student_id_settings
  FOR EACH ROW EXECUTE FUNCTION app_private.protect_student_id_sequence_policy();

CREATE TABLE public.student_id_counters (
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE RESTRICT,
  sequence_year integer NOT NULL,
  last_value bigint NOT NULL DEFAULT 0 CHECK (last_value >= 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (school_id, sequence_year)
);

CREATE TABLE public.students (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE RESTRICT,
  student_number text NOT NULL,
  admission_number text,
  first_name text NOT NULL CHECK (length(trim(first_name)) BETWEEN 1 AND 100),
  last_name text NOT NULL CHECK (length(trim(last_name)) BETWEEN 1 AND 100),
  other_names text CHECK (other_names IS NULL OR length(trim(other_names)) <= 100),
  date_of_birth date,
  sex text NOT NULL DEFAULT 'not_recorded' CHECK (sex IN ('female', 'male', 'not_recorded')),
  status text NOT NULL DEFAULT 'applicant' CHECK (status IN ('applicant', 'admitted', 'enrolled', 'withdrawn', 'graduated', 'archived')),
  admission_date date,
  leaving_date date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  UNIQUE (id, school_id),
  UNIQUE (school_id, student_number),
  CHECK (admission_number IS NULL OR length(trim(admission_number)) BETWEEN 1 AND 40),
  CHECK (date_of_birth IS NULL OR date_of_birth <= CURRENT_DATE),
  CHECK (admission_date IS NULL OR date_of_birth IS NULL OR admission_date >= date_of_birth),
  CHECK (leaving_date IS NULL OR admission_date IS NULL OR leaving_date >= admission_date),
  CHECK (status NOT IN ('admitted', 'enrolled') OR admission_date IS NOT NULL),
  CHECK (status NOT IN ('withdrawn', 'graduated') OR leaving_date IS NOT NULL)
);
CREATE UNIQUE INDEX students_admission_number_uq
  ON public.students (school_id, lower(trim(admission_number)))
  WHERE admission_number IS NOT NULL;
CREATE INDEX students_school_name_idx ON public.students (school_id, lower(last_name), lower(first_name));
CREATE INDEX students_school_status_idx ON public.students (school_id, status, created_at DESC);

CREATE TABLE public.guardians (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE RESTRICT,
  first_name text NOT NULL CHECK (length(trim(first_name)) BETWEEN 1 AND 100),
  last_name text NOT NULL CHECK (length(trim(last_name)) BETWEEN 1 AND 100),
  phone_e164 text,
  email text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, school_id),
  CHECK (phone_e164 IS NOT NULL OR email IS NOT NULL)
);

CREATE TABLE public.student_guardians (
  school_id uuid NOT NULL,
  student_id uuid NOT NULL,
  guardian_id uuid NOT NULL,
  relationship text NOT NULL CHECK (length(trim(relationship)) BETWEEN 1 AND 60),
  is_primary_contact boolean NOT NULL DEFAULT false,
  can_receive_academic_updates boolean NOT NULL DEFAULT false,
  can_receive_finance_updates boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (student_id, guardian_id),
  FOREIGN KEY (student_id, school_id) REFERENCES public.students(id, school_id) ON DELETE RESTRICT,
  FOREIGN KEY (guardian_id, school_id) REFERENCES public.guardians(id, school_id) ON DELETE RESTRICT
);
CREATE UNIQUE INDEX student_guardians_one_primary_uq
  ON public.student_guardians (school_id, student_id)
  WHERE is_primary_contact;

CREATE TABLE public.student_status_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL,
  student_id uuid NOT NULL,
  from_status text CHECK (from_status IS NULL OR from_status IN ('applicant', 'admitted', 'enrolled', 'withdrawn', 'graduated', 'archived')),
  to_status text NOT NULL CHECK (to_status IN ('applicant', 'admitted', 'enrolled', 'withdrawn', 'graduated', 'archived')),
  reason text,
  actor_user_id uuid,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (student_id, school_id) REFERENCES public.students(id, school_id) ON DELETE RESTRICT
);
CREATE INDEX student_status_events_history_idx
  ON public.student_status_events (school_id, student_id, occurred_at DESC);

CREATE OR REPLACE FUNCTION app_private.next_student_number(p_school_id uuid, p_year integer)
RETURNS text
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public, app_private
AS $$
DECLARE
  v_settings public.student_id_settings%ROWTYPE;
  v_sequence_year integer;
  v_next bigint;
  v_parts text[];
BEGIN
  IF p_school_id IS DISTINCT FROM app_private.current_school_id() THEN
    RAISE EXCEPTION 'student ID generation requires the active school context'
      USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_settings
  FROM public.student_id_settings
  WHERE school_id = p_school_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'student ID settings are not configured for this school';
  END IF;

  v_sequence_year := CASE WHEN v_settings.reset_each_year THEN p_year ELSE 0 END;
  INSERT INTO public.student_id_counters (school_id, sequence_year, last_value)
  VALUES (p_school_id, v_sequence_year, 1)
  ON CONFLICT (school_id, sequence_year)
  DO UPDATE SET last_value = public.student_id_counters.last_value + 1,
                updated_at = now()
  RETURNING last_value INTO v_next;

  v_parts := ARRAY[v_settings.prefix];
  IF v_settings.include_year THEN
    v_parts := array_append(v_parts, p_year::text);
  END IF;
  v_parts := array_append(v_parts, lpad(v_next::text, v_settings.sequence_padding, '0'));
  RETURN array_to_string(v_parts, '-');
END;
$$;

CREATE OR REPLACE FUNCTION app_private.assign_student_number()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public, app_private
AS $$
DECLARE
  v_year integer;
BEGIN
  -- Ignore client-supplied values: only the database counter may issue this ID.
  v_year := COALESCE(EXTRACT(YEAR FROM NEW.admission_date)::integer, EXTRACT(YEAR FROM CURRENT_DATE)::integer);
  NEW.student_number := app_private.next_student_number(NEW.school_id, v_year);
  RETURN NEW;
END;
$$;

CREATE TRIGGER students_assign_number
  BEFORE INSERT ON public.students
  FOR EACH ROW EXECUTE FUNCTION app_private.assign_student_number();

CREATE OR REPLACE FUNCTION app_private.protect_student_identity()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.school_id IS DISTINCT FROM OLD.school_id
     OR NEW.student_number IS DISTINCT FROM OLD.student_number THEN
    RAISE EXCEPTION 'student internal ID, school and generated student number are immutable';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER students_identity_immutable
  BEFORE UPDATE ON public.students
  FOR EACH ROW EXECUTE FUNCTION app_private.protect_student_identity();

CREATE OR REPLACE FUNCTION app_private.record_student_status_change()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.student_status_events (school_id, student_id, from_status, to_status, actor_user_id)
    VALUES (NEW.school_id, NEW.id, NULL, NEW.status, app_private.current_user_id());
  ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO public.student_status_events (school_id, student_id, from_status, to_status, actor_user_id)
    VALUES (NEW.school_id, NEW.id, OLD.status, NEW.status, app_private.current_user_id());
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER students_status_history
  AFTER INSERT OR UPDATE OF status ON public.students
  FOR EACH ROW EXECUTE FUNCTION app_private.record_student_status_change();

DO $$
DECLARE
  table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'student_id_settings', 'student_id_counters', 'students',
    'guardians', 'student_guardians', 'student_status_events'
  ]
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', table_name);
    EXECUTE format('CREATE POLICY tenant_isolation ON public.%I USING (school_id = app_private.current_school_id()) WITH CHECK (school_id = app_private.current_school_id())', table_name);
  END LOOP;
END $$;

INSERT INTO public.permission_catalog (permission_key, description) VALUES
  ('students.status.transition', 'Change a learner lifecycle status with a recorded reason'),
  ('students.guardians.manage', 'Link guardians and manage contact preferences'),
  ('students.id_settings.manage', 'Configure school student ID format and numbering')
ON CONFLICT (permission_key) DO NOTHING;

COMMIT;
