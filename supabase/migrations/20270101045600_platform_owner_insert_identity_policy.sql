-- The command function already enforces active platform-admin AAL2 and
-- two-factor attestation. Keep the RLS policy focused on the three-identity
-- invariant; the table CHECK constraints enforce the same invariant as well.
DROP POLICY IF EXISTS platform_admins_function_owner_insert ON public.platform_admins;
CREATE POLICY platform_admins_function_owner_insert
  ON public.platform_admins
  FOR INSERT
  TO rendo_function_owner
  WITH CHECK (
    auth_user_id <> created_by_auth_user_id
    AND auth_user_id <> approved_by_auth_user_id
    AND created_by_auth_user_id <> approved_by_auth_user_id
  );
