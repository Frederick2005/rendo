-- The bootstrap command sets this transaction-local marker only after its
-- requester/approver/target checks. Permit its ON CONFLICT upgrade path too.
DROP POLICY IF EXISTS platform_admins_function_owner_update ON public.platform_admins;
CREATE POLICY platform_admins_function_owner_update
  ON public.platform_admins
  FOR UPDATE
  TO rendo_function_owner
  USING (
    app_private.is_platform_admin()
    OR current_setting('app.platform_owner_bootstrap', true) = 'true'
  )
  WITH CHECK (
    app_private.is_platform_admin()
    OR current_setting('app.platform_owner_bootstrap', true) = 'true'
  );
