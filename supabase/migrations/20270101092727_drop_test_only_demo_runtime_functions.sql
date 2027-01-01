-- Remove private demo read functions previously installed on the hosted
-- test project. They are recreated only by supabase/tests/demo_access_setup.sql.
-- No school or learner data is deleted.
BEGIN;

SET LOCAL ROLE rendo_function_owner;
DROP FUNCTION IF EXISTS app_private.list_demo_schools_for_current_user();
DROP FUNCTION IF EXISTS app_private.list_demo_students_for_current_user(uuid, text, integer, integer);
RESET ROLE;

COMMIT;
