-- The function owner is NOLOGIN and is never granted to app roles. Its only
-- platform_admins writes are performed by the server-only, MFA-gated bootstrap
-- command; row-level constraints still enforce distinct identities.
DROP POLICY IF EXISTS platform_admins_function_owner ON public.platform_admins;
CREATE POLICY platform_admins_function_owner
  ON public.platform_admins
  FOR SELECT
  TO rendo_function_owner
  USING (true);

DROP POLICY IF EXISTS platform_admins_function_owner_insert ON public.platform_admins;
CREATE POLICY platform_admins_function_owner_insert
  ON public.platform_admins
  FOR INSERT
  TO rendo_function_owner
  WITH CHECK (true);

DROP POLICY IF EXISTS platform_admins_function_owner_update ON public.platform_admins;
CREATE POLICY platform_admins_function_owner_update
  ON public.platform_admins
  FOR UPDATE
  TO rendo_function_owner
  USING (true)
  WITH CHECK (true);
