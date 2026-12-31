-- Disposable PostgreSQL integration test for migration 0001.
-- Run only against an empty, disposable database as a database administrator.
CREATE ROLE rendo_runtime NOLOGIN;
GRANT USAGE ON SCHEMA public, app_private TO rendo_runtime;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA app_private TO rendo_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.schools, public.school_memberships TO rendo_runtime;

INSERT INTO public.schools (id, slug, name)
VALUES
  ('10000000-0000-4000-8000-000000000001', 'school-a-test', 'School A Test'),
  ('20000000-0000-4000-8000-000000000002', 'school-b-test', 'School B Test');

INSERT INTO public.users (id, display_name, email)
VALUES
  ('30000000-0000-4000-8000-000000000003', 'A User', 'a-user@example.invalid'),
  ('40000000-0000-4000-8000-000000000004', 'B User', 'b-user@example.invalid');

INSERT INTO public.school_memberships (id, school_id, user_id, status)
VALUES
  ('50000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000003', 'active'),
  ('60000000-0000-4000-8000-000000000006', '20000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000004', 'active');

BEGIN;
SET LOCAL ROLE rendo_runtime;
SELECT set_config('app.current_school_id', '10000000-0000-4000-8000-000000000001', true);

DO $$
DECLARE
  visible_schools integer;
  visible_memberships integer;
BEGIN
  SELECT count(*) INTO visible_schools FROM public.schools;
  IF visible_schools <> 1 THEN
    RAISE EXCEPTION 'RLS school read isolation failed: expected 1 row, got %', visible_schools;
  END IF;

  SELECT count(*) INTO visible_memberships FROM public.school_memberships;
  IF visible_memberships <> 1 THEN
    RAISE EXCEPTION 'RLS membership read isolation failed: expected 1 row, got %', visible_memberships;
  END IF;

  UPDATE public.schools SET name = 'Tampered School B'
  WHERE id = '20000000-0000-4000-8000-000000000002';
  IF FOUND THEN
    RAISE EXCEPTION 'RLS update isolation failed: cross-tenant row was updated';
  END IF;

  DELETE FROM public.school_memberships
  WHERE id = '60000000-0000-4000-8000-000000000006';
  IF FOUND THEN
    RAISE EXCEPTION 'RLS delete isolation failed: cross-tenant row was deleted';
  END IF;

  BEGIN
    INSERT INTO public.schools (id, slug, name)
    VALUES ('70000000-0000-4000-8000-000000000007', 'school-c-test', 'School C Test');
    RAISE EXCEPTION 'RLS write isolation failed: cross-tenant insert unexpectedly succeeded';
  EXCEPTION
    WHEN insufficient_privilege THEN
      NULL;
  END;

  PERFORM set_config('app.current_school_id', '', true);
  SELECT count(*) INTO visible_schools FROM public.schools;
  IF visible_schools <> 0 THEN
    RAISE EXCEPTION 'RLS missing-context test failed: expected 0 rows, got %', visible_schools;
  END IF;
END;
$$;

ROLLBACK;
