-- The bootstrap INSERT policy must validate the active AAL2 operator and
-- keep the target distinct. Reuse the server-attested assertion rather than a
-- weaker boolean check in the RLS policy.
DROP POLICY IF EXISTS platform_admins_function_owner_insert ON public.platform_admins;
CREATE POLICY platform_admins_function_owner_insert
  ON public.platform_admins
  FOR INSERT
  TO rendo_function_owner
  WITH CHECK (
    auth_user_id <> app_private.assert_platform_admin_bootstrap_mfa()
  );
