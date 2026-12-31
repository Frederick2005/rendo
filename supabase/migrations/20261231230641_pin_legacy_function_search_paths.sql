-- Harden legacy trigger/helper functions carried forward from the provider-neutral baseline.
-- Functions that already pin an empty or explicit search_path are left unchanged.
BEGIN;
DO $search_path$
DECLARE
  v_function regprocedure;
BEGIN
  FOR v_function IN
    SELECT p.oid::regprocedure
    FROM pg_proc AS p
    JOIN pg_namespace AS n ON n.oid = p.pronamespace
    WHERE n.nspname = 'app_private'
      AND NOT EXISTS (
        SELECT 1
        FROM unnest(COALESCE(p.proconfig, ARRAY[]::text[])) AS setting
        WHERE setting LIKE 'search_path=%'
      )
  LOOP
    EXECUTE format(
      'ALTER FUNCTION %s SET search_path = pg_catalog, public, app_private',
      v_function
    );
  END LOOP;
END
$search_path$;
COMMIT;
