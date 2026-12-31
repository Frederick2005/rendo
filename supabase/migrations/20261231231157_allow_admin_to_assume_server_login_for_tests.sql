-- Allow the managed database administrator to exercise the exact server-login role chain in tests.
-- This does not grant the application runtime role any table privileges.
BEGIN;
GRANT rendo_server_login TO postgres;
COMMIT;
