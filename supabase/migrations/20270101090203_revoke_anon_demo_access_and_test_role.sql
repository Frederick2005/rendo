-- Anonymous users must never be able to inspect school or learner data.
-- The synthetic demo is now available only after an authenticated school
-- membership has been established by the server.
BEGIN;

DO $drop_anon_policies$
DECLARE
  v_policy record;
BEGIN
  FOR v_policy IN
    SELECT schemaname, tablename, policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND 'anon' = ANY (roles)
  LOOP
    EXECUTE format(
      'DROP POLICY %I ON %I.%I',
      v_policy.policyname,
      v_policy.schemaname,
      v_policy.tablename
    );
  END LOOP;
END
$drop_anon_policies$;

DO $revoke_anon_column_grants$
DECLARE
  v_grant record;
BEGIN
  FOR v_grant IN
    SELECT table_schema, table_name,
           string_agg(quote_ident(column_name), ', ' ORDER BY column_name) AS columns
    FROM information_schema.column_privileges
    WHERE grantee = 'anon'
      AND table_schema = 'public'
    GROUP BY table_schema, table_name
  LOOP
    EXECUTE format(
      'REVOKE ALL (%s) ON TABLE %I.%I FROM anon',
      v_grant.columns,
      v_grant.table_schema,
      v_grant.table_name
    );
  END LOOP;
END
$revoke_anon_column_grants$;

REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA public FROM anon;
REVOKE ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public FROM anon;
REVOKE ALL PRIVILEGES ON ALL FUNCTIONS IN SCHEMA public FROM anon;
REVOKE ALL PRIVILEGES ON SCHEMA public FROM anon;

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL ON TABLES FROM anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL ON SEQUENCES FROM anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE EXECUTE ON FUNCTIONS FROM anon;

DROP FUNCTION IF EXISTS public.rendo_demo_schools();
DROP FUNCTION IF EXISTS public.rendo_demo_students(uuid, text, integer, integer);
DROP FUNCTION IF EXISTS public.rendo_demo_modules(uuid);
DROP FUNCTION IF EXISTS public.rendo_demo_subscription(uuid);

-- This membership existed only to let local SQL tests SET ROLE. The test
-- harness grants it temporarily inside its disposable database instead.
REVOKE rendo_server_login FROM postgres;


COMMIT;
