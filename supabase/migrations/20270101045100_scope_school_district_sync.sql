-- Permit only the trusted school-settings trigger to synchronize the
-- denormalized district field. The non-login function owner receives no
-- general UPDATE privilege on schools.
BEGIN;

GRANT UPDATE (district) ON public.schools TO rendo_function_owner;

DROP POLICY IF EXISTS schools_function_owner_district_sync ON public.schools;
CREATE POLICY schools_function_owner_district_sync
  ON public.schools
  FOR UPDATE
  TO rendo_function_owner
  USING (id::text = current_setting('app.requested_school_id', true))
  WITH CHECK (id::text = current_setting('app.requested_school_id', true));

CREATE OR REPLACE FUNCTION app_private.sync_school_district_from_settings()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  PERFORM set_config('app.requested_school_id', NEW.school_id::text, true);

  UPDATE public.schools
  SET district = COALESCE(NEW.settings ->> 'district', '')
  WHERE id = NEW.school_id;

  RETURN NEW;
END
$function$;

ALTER FUNCTION app_private.sync_school_district_from_settings()
  OWNER TO rendo_function_owner;

COMMIT;
