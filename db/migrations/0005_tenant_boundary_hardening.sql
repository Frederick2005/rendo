-- Closes three gaps found by review of migrations 0001-0004.
-- PostgreSQL 16+. Apply after 0004_academic_structure_and_enrolments.sql.
BEGIN;

-- 1. users and user_auth_identities had no RLS, so any school could read every
-- account. A school sees its own members; a person sees their own record.
-- Creating accounts and looking one up at sign-in happen before a school context
-- exists and need a separate, narrowly scoped path when authentication is built.
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
CREATE POLICY users_visible ON public.users
  FOR SELECT
  USING (
    id = app_private.current_user_id()
    OR EXISTS (
      SELECT 1 FROM public.school_memberships m
      WHERE m.user_id = users.id AND m.school_id = app_private.current_school_id()
    )
  );
CREATE POLICY users_update_self ON public.users
  FOR UPDATE
  USING (id = app_private.current_user_id())
  WITH CHECK (id = app_private.current_user_id());

ALTER TABLE public.user_auth_identities ENABLE ROW LEVEL SECURITY;
CREATE POLICY identities_self ON public.user_auth_identities
  USING (user_id = app_private.current_user_id())
  WITH CHECK (user_id = app_private.current_user_id());

-- 2. processed_events could point at another school's event (foreign keys are not
-- filtered by RLS), which would make that school's event look already handled.
ALTER TABLE public.outbox_events ADD CONSTRAINT outbox_events_id_school_uq UNIQUE (id, school_id);
ALTER TABLE public.processed_events DROP CONSTRAINT processed_events_event_id_fkey;
ALTER TABLE public.processed_events
  ADD CONSTRAINT processed_events_event_school_fkey
  FOREIGN KEY (event_id, school_id) REFERENCES public.outbox_events(id, school_id) ON DELETE RESTRICT;

-- 3. student status history could be edited or deleted.
CREATE OR REPLACE FUNCTION app_private.reject_student_status_event_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'student status history is append-only';
END;
$$;
CREATE TRIGGER student_status_events_append_only
  BEFORE UPDATE OR DELETE ON public.student_status_events
  FOR EACH ROW EXECUTE FUNCTION app_private.reject_student_status_event_mutation();

COMMIT;
