-- Keep the Auth profile trigger insert-only; Auth user IDs are unique, so conflict handling is unnecessary.
BEGIN;
CREATE OR REPLACE FUNCTION app_private.on_auth_user_created()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  INSERT INTO public.users (auth_user_id) VALUES (NEW.id);
  RETURN NEW;
END;
$fn$;
ALTER FUNCTION app_private.on_auth_user_created() OWNER TO rendo_auth_trigger_owner;
COMMIT;
