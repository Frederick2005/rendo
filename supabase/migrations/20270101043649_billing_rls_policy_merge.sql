-- Consolidate payment-worker RLS into the existing function-owner policies,
-- avoiding duplicate permissive policies while retaining the scoped worker path.
ALTER POLICY school_subscriptions_function_owner_scope
  ON public.school_subscriptions
  USING (
    app_private.is_active_member(school_id)
    OR app_private.is_platform_admin()
    OR (SELECT current_setting('app.payment_worker', true)) = 'true'
  )
  WITH CHECK (
    app_private.is_active_member(school_id)
    OR app_private.is_platform_admin()
    OR (SELECT current_setting('app.payment_worker', true)) = 'true'
  );

ALTER POLICY subscription_invoices_function_owner_scope
  ON public.subscription_invoices
  USING (
    app_private.is_active_member(school_id)
    OR app_private.is_platform_admin()
    OR (SELECT current_setting('app.payment_worker', true)) = 'true'
  )
  WITH CHECK (
    app_private.is_active_member(school_id)
    OR app_private.is_platform_admin()
    OR (SELECT current_setting('app.payment_worker', true)) = 'true'
  );

ALTER POLICY subscription_events_function_owner_insert
  ON public.subscription_events
  WITH CHECK (
    app_private.is_active_member(school_id)
    OR app_private.is_platform_admin()
    OR (SELECT current_setting('app.payment_worker', true)) = 'true'
  );

DROP POLICY IF EXISTS school_subscriptions_payment_worker ON public.school_subscriptions;
DROP POLICY IF EXISTS subscription_invoices_payment_worker ON public.subscription_invoices;
DROP POLICY IF EXISTS subscription_events_payment_worker ON public.subscription_events;

ALTER POLICY platform_payment_attempts_function_owner_scope
  ON public.platform_payment_attempts
  USING (
    app_private.is_active_member(school_id)
    OR app_private.is_platform_admin()
    OR (SELECT current_setting('app.payment_worker', true)) = 'true'
  )
  WITH CHECK (
    app_private.is_active_member(school_id)
    OR app_private.is_platform_admin()
    OR (SELECT current_setting('app.payment_worker', true)) = 'true'
  );

ALTER POLICY platform_payment_events_function_owner_scope
  ON public.platform_payment_events
  USING ((SELECT current_setting('app.payment_worker', true)) = 'true')
  WITH CHECK ((SELECT current_setting('app.payment_worker', true)) = 'true');

ALTER POLICY platform_payments_function_owner_scope
  ON public.platform_payments
  USING (
    app_private.is_active_member(school_id)
    OR app_private.is_platform_admin()
    OR (SELECT current_setting('app.payment_worker', true)) = 'true'
  )
  WITH CHECK (
    app_private.is_active_member(school_id)
    OR app_private.is_platform_admin()
    OR (SELECT current_setting('app.payment_worker', true)) = 'true'
  );

CREATE INDEX IF NOT EXISTS platform_payment_attempts_creator_idx
  ON public.platform_payment_attempts (created_by_auth_user_id);
CREATE INDEX IF NOT EXISTS platform_owner_bootstrap_target_idx
  ON public.platform_owner_bootstrap_requests (target_auth_user_id);
CREATE INDEX IF NOT EXISTS platform_owner_bootstrap_requester_idx
  ON public.platform_owner_bootstrap_requests (requested_by_auth_user_id);
CREATE INDEX IF NOT EXISTS platform_owner_bootstrap_approver_idx
  ON public.platform_owner_bootstrap_requests (approved_by_auth_user_id);
CREATE INDEX IF NOT EXISTS platform_admins_creator_idx
  ON public.platform_admins (created_by_auth_user_id);
CREATE INDEX IF NOT EXISTS platform_admins_approver_idx
  ON public.platform_admins (approved_by_auth_user_id);
