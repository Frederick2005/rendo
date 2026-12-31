-- Grant the non-login function owner the minimum Auth schema visibility needed by auth.uid()/auth.jwt().
BEGIN;
GRANT USAGE ON SCHEMA auth TO rendo_function_owner;
GRANT EXECUTE ON FUNCTION auth.uid() TO rendo_function_owner;
GRANT EXECUTE ON FUNCTION auth.jwt() TO rendo_function_owner;
COMMIT;
