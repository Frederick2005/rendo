-- Trigger functions are invoked by their triggers; they are not callable RPCs.
-- Remove the default PUBLIC EXECUTE grant so they do not expand the private
-- helper allow-list exposed to authenticated users.
REVOKE ALL ON FUNCTION app_private.create_trial_subscription_for_school()
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION app_private.sync_school_district_from_settings()
  FROM PUBLIC, anon, authenticated;
