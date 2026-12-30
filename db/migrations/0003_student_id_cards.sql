-- Tenant-scoped student identity card templates, issues and audit history.
-- PostgreSQL 16+. Apply after 0002_student_records_and_ids.sql.
BEGIN;
CREATE TABLE public.student_card_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE RESTRICT,
  name text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 80),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'archived')),
  width_mm numeric(6,2) NOT NULL CHECK (width_mm BETWEEN 40 AND 120),
  height_mm numeric(6,2) NOT NULL CHECK (height_mm BETWEEN 30 AND 180),
  orientation text NOT NULL CHECK (orientation IN ('landscape', 'portrait')),
  template_data jsonb NOT NULL CHECK (jsonb_typeof(template_data) = 'object'),
  created_by uuid, updated_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, school_id), UNIQUE (school_id, name, version)
);
CREATE INDEX student_card_templates_school_status_idx ON public.student_card_templates (school_id, status, updated_at DESC);
CREATE TABLE public.student_card_issues (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL, student_id uuid NOT NULL, template_id uuid NOT NULL,
  template_version integer NOT NULL CHECK (template_version > 0),
  render_snapshot jsonb NOT NULL CHECK (jsonb_typeof(render_snapshot) = 'object'),
  verification_token_hash bytea NOT NULL UNIQUE CHECK (octet_length(verification_token_hash) = 32),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revoked', 'replaced')),
  issued_at timestamptz NOT NULL DEFAULT now(), issued_by uuid,
  revoked_at timestamptz, revoked_by uuid, revoke_reason text, replaces_issue_id uuid,
  FOREIGN KEY (student_id, school_id) REFERENCES public.students(id, school_id) ON DELETE RESTRICT,
  FOREIGN KEY (template_id, school_id) REFERENCES public.student_card_templates(id, school_id) ON DELETE RESTRICT,
  FOREIGN KEY (replaces_issue_id, school_id) REFERENCES public.student_card_issues(id, school_id) ON DELETE RESTRICT,
  UNIQUE (id, school_id),
  CHECK ((status = 'active' AND revoked_at IS NULL AND revoked_by IS NULL AND revoke_reason IS NULL) OR (status IN ('revoked', 'replaced') AND revoked_at IS NOT NULL AND revoked_by IS NOT NULL AND revoke_reason IS NOT NULL AND length(trim(revoke_reason)) BETWEEN 5 AND 500))
);
CREATE INDEX student_card_issues_student_idx ON public.student_card_issues (school_id, student_id, issued_at DESC);
CREATE INDEX student_card_issues_active_idx ON public.student_card_issues (school_id, issued_at DESC) WHERE status = 'active';
CREATE OR REPLACE FUNCTION app_private.validate_student_card_issue()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER
SET search_path = pg_catalog, public, app_private AS $$
DECLARE
  v_student_status text;
  v_template_status text;
BEGIN
  IF NEW.school_id IS DISTINCT FROM app_private.current_school_id() THEN
    RAISE EXCEPTION 'student card issue requires the active school context' USING ERRCODE = '42501';
  END IF;
  SELECT status INTO v_student_status FROM public.students WHERE id = NEW.student_id AND school_id = NEW.school_id;
  SELECT status INTO v_template_status FROM public.student_card_templates WHERE id = NEW.template_id AND school_id = NEW.school_id;
  IF v_student_status IS DISTINCT FROM 'enrolled' THEN
    RAISE EXCEPTION 'only enrolled students can receive standard identity cards';
  END IF;
  IF v_template_status IS DISTINCT FROM 'active' THEN
    RAISE EXCEPTION 'student card template must be active before issue';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER student_card_issues_validate
  BEFORE INSERT ON public.student_card_issues
  FOR EACH ROW EXECUTE FUNCTION app_private.validate_student_card_issue();

CREATE OR REPLACE FUNCTION app_private.protect_student_card_template_version()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id OR NEW.school_id IS DISTINCT FROM OLD.school_id
     OR NEW.name IS DISTINCT FROM OLD.name OR NEW.version IS DISTINCT FROM OLD.version
     OR NEW.width_mm IS DISTINCT FROM OLD.width_mm OR NEW.height_mm IS DISTINCT FROM OLD.height_mm
     OR NEW.orientation IS DISTINCT FROM OLD.orientation OR NEW.template_data IS DISTINCT FROM OLD.template_data
     OR NEW.created_at IS DISTINCT FROM OLD.created_at OR NEW.created_by IS DISTINCT FROM OLD.created_by THEN
    RAISE EXCEPTION 'create a new student card template version instead of editing a published template';
  END IF;
  IF OLD.status <> 'draft' AND NEW.status <> 'archived' AND NEW.status IS DISTINCT FROM OLD.status THEN
    RAISE EXCEPTION 'published student card templates may only be archived';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER student_card_templates_version_immutable
  BEFORE UPDATE ON public.student_card_templates
  FOR EACH ROW EXECUTE FUNCTION app_private.protect_student_card_template_version();

CREATE TABLE public.student_card_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), school_id uuid NOT NULL, issue_id uuid NOT NULL,
  action text NOT NULL CHECK (action IN ('issued', 'reprinted', 'revoked', 'exported')),
  actor_user_id uuid, reason text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(metadata) = 'object'),
  occurred_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (issue_id, school_id) REFERENCES public.student_card_issues(id, school_id) ON DELETE RESTRICT,
  CHECK (reason IS NULL OR length(trim(reason)) BETWEEN 5 AND 500)
);
CREATE INDEX student_card_events_issue_idx ON public.student_card_events (school_id, issue_id, occurred_at DESC);
CREATE UNIQUE INDEX student_card_issues_one_active_per_student_uq ON public.student_card_issues (school_id, student_id) WHERE status = 'active';
CREATE OR REPLACE FUNCTION app_private.reject_student_card_event_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'student card events are append-only';
END;
$$;
CREATE TRIGGER student_card_events_append_only BEFORE UPDATE OR DELETE ON public.student_card_events FOR EACH ROW EXECUTE FUNCTION app_private.reject_student_card_event_mutation();
CREATE OR REPLACE FUNCTION app_private.protect_student_card_issue_identity()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id OR NEW.school_id IS DISTINCT FROM OLD.school_id OR NEW.student_id IS DISTINCT FROM OLD.student_id OR NEW.template_id IS DISTINCT FROM OLD.template_id OR NEW.template_version IS DISTINCT FROM OLD.template_version OR NEW.render_snapshot IS DISTINCT FROM OLD.render_snapshot OR NEW.verification_token_hash IS DISTINCT FROM OLD.verification_token_hash OR NEW.issued_at IS DISTINCT FROM OLD.issued_at OR NEW.issued_by IS DISTINCT FROM OLD.issued_by OR NEW.replaces_issue_id IS DISTINCT FROM OLD.replaces_issue_id THEN
    RAISE EXCEPTION 'issued student card identity and render snapshot are immutable';
  END IF;
  IF OLD.status <> 'active' AND NEW IS DISTINCT FROM OLD THEN RAISE EXCEPTION 'a revoked or replaced student card issue is immutable'; END IF;
  IF NEW.status IS DISTINCT FROM OLD.status AND NEW.status NOT IN ('revoked', 'replaced') THEN RAISE EXCEPTION 'student card issues may only transition from active to revoked or replaced'; END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER student_card_issues_identity_immutable BEFORE UPDATE ON public.student_card_issues FOR EACH ROW EXECUTE FUNCTION app_private.protect_student_card_issue_identity();
ALTER TABLE public.student_card_templates ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON public.student_card_templates USING (school_id = app_private.current_school_id()) WITH CHECK (school_id = app_private.current_school_id());
ALTER TABLE public.student_card_issues ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON public.student_card_issues USING (school_id = app_private.current_school_id()) WITH CHECK (school_id = app_private.current_school_id());
ALTER TABLE public.student_card_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON public.student_card_events USING (school_id = app_private.current_school_id()) WITH CHECK (school_id = app_private.current_school_id());
INSERT INTO public.permission_catalog (permission_key, description) VALUES
  ('students.cards.read', 'View student ID card templates and issue history'),
  ('students.cards.design', 'Create, edit and publish student ID card templates'),
  ('students.cards.issue', 'Issue individual and batch student identity cards'),
  ('students.cards.reprint', 'Reprint or replace a card with a recorded reason'),
  ('students.cards.revoke', 'Revoke a student identity card'),
  ('students.cards.export', 'Export authorised student identity cards for printing')
ON CONFLICT (permission_key) DO NOTHING;
COMMIT;
