-- Phase 1b subscription billing: Rendo's own subscription invoices only.
-- This does not collect school fees or hold school funds.

CREATE TABLE IF NOT EXISTS public.platform_payment_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE RESTRICT,
  invoice_id uuid NOT NULL REFERENCES public.subscription_invoices(id) ON DELETE RESTRICT,
  provider_key text NOT NULL DEFAULT 'flutterwave' CHECK (provider_key = 'flutterwave'),
  tx_ref text NOT NULL UNIQUE,
  idempotency_key text NOT NULL,
  amount_minor bigint NOT NULL CHECK (amount_minor > 0),
  currency_code character(3) NOT NULL,
  status text NOT NULL DEFAULT 'created'
    CHECK (status IN ('created', 'pending', 'successful', 'failed', 'expired')),
  checkout_url text,
  provider_transaction_id text UNIQUE,
  created_by_auth_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  verified_at timestamptz,
  UNIQUE (school_id, idempotency_key)
);

CREATE TABLE IF NOT EXISTS public.platform_payment_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_key text NOT NULL CHECK (provider_key = 'flutterwave'),
  provider_event_id text NOT NULL UNIQUE,
  tx_ref text NOT NULL,
  event_key text NOT NULL,
  payload_sha256 text NOT NULL CHECK (payload_sha256 ~ '^[0-9a-f]{64}$'),
  received_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz
);

CREATE TABLE IF NOT EXISTS public.platform_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE RESTRICT,
  invoice_id uuid NOT NULL UNIQUE REFERENCES public.subscription_invoices(id) ON DELETE RESTRICT,
  attempt_id uuid NOT NULL UNIQUE REFERENCES public.platform_payment_attempts(id) ON DELETE RESTRICT,
  provider_key text NOT NULL CHECK (provider_key = 'flutterwave'),
  provider_transaction_id text NOT NULL UNIQUE,
  tx_ref text NOT NULL UNIQUE,
  amount_minor bigint NOT NULL CHECK (amount_minor > 0),
  currency_code character(3) NOT NULL,
  paid_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS platform_payment_attempts_school_status_idx
  ON public.platform_payment_attempts (school_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS platform_payment_attempts_invoice_idx
  ON public.platform_payment_attempts (invoice_id);
CREATE UNIQUE INDEX IF NOT EXISTS platform_payment_attempts_one_open_per_invoice
  ON public.platform_payment_attempts (invoice_id)
  WHERE status IN ('created', 'pending');
CREATE INDEX IF NOT EXISTS platform_payment_events_tx_ref_idx
  ON public.platform_payment_events (tx_ref);
CREATE INDEX IF NOT EXISTS platform_payments_school_paid_idx
  ON public.platform_payments (school_id, paid_at DESC);

ALTER TABLE public.platform_payment_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_payment_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_payments ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.platform_payment_attempts, public.platform_payment_events, public.platform_payments
FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.platform_payment_attempts TO rendo_function_owner;
GRANT SELECT, INSERT ON public.platform_payment_events, public.platform_payments TO rendo_function_owner;

CREATE POLICY platform_payment_attempts_function_owner_scope
  ON public.platform_payment_attempts FOR ALL TO rendo_function_owner
  USING (
    app_private.is_active_member(school_id)
    OR app_private.is_platform_admin()
    OR current_setting('app.payment_worker', true) = 'true'
  )
  WITH CHECK (
    app_private.is_active_member(school_id)
    OR app_private.is_platform_admin()
    OR current_setting('app.payment_worker', true) = 'true'
  );

CREATE POLICY platform_payment_events_function_owner_scope
  ON public.platform_payment_events FOR ALL TO rendo_function_owner
  USING (current_setting('app.payment_worker', true) = 'true')
  WITH CHECK (current_setting('app.payment_worker', true) = 'true');

CREATE POLICY platform_payments_function_owner_scope
  ON public.platform_payments FOR ALL TO rendo_function_owner
  USING (
    app_private.is_active_member(school_id)
    OR app_private.is_platform_admin()
    OR current_setting('app.payment_worker', true) = 'true'
  )
  WITH CHECK (
    app_private.is_active_member(school_id)
    OR app_private.is_platform_admin()
    OR current_setting('app.payment_worker', true) = 'true'
  );

CREATE POLICY subscription_invoices_payment_worker
  ON public.subscription_invoices FOR ALL TO rendo_function_owner
  USING (current_setting('app.payment_worker', true) = 'true')
  WITH CHECK (current_setting('app.payment_worker', true) = 'true');

CREATE POLICY school_subscriptions_payment_worker
  ON public.school_subscriptions FOR ALL TO rendo_function_owner
  USING (current_setting('app.payment_worker', true) = 'true')
  WITH CHECK (current_setting('app.payment_worker', true) = 'true');

CREATE POLICY subscription_events_payment_worker
  ON public.subscription_events FOR INSERT TO rendo_function_owner
  WITH CHECK (current_setting('app.payment_worker', true) = 'true');

GRANT CREATE ON SCHEMA app_private TO rendo_function_owner;

CREATE OR REPLACE FUNCTION app_private.issue_subscription_invoice(p_school_id uuid)
RETURNS TABLE (
  invoice_id uuid,
  invoice_number text,
  amount_minor bigint,
  currency_code text,
  due_at timestamptz,
  period_start timestamptz,
  period_end timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor_id uuid;
  v_subscription public.school_subscriptions%ROWTYPE;
  v_plan public.subscription_plans%ROWTYPE;
  v_period_start timestamptz;
  v_period_end timestamptz;
  v_invoice_id uuid;
  v_invoice_number text;
BEGIN
  v_actor_id := app_private.assert_actor_permission_and_mfa(p_school_id, 'subscriptions.manage', true);

  SELECT * INTO v_subscription
  FROM public.school_subscriptions
  WHERE school_id = p_school_id
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'school subscription not found'; END IF;

  SELECT * INTO v_plan
  FROM public.subscription_plans
  WHERE id = v_subscription.plan_id AND is_active = true;
  IF NOT FOUND OR v_plan.amount_minor <= 0 THEN
    RAISE EXCEPTION 'current subscription plan is not billable';
  END IF;

  IF v_subscription.status IN ('cancelled', 'suspended', 'read_only') THEN
    RAISE EXCEPTION 'subscription cannot be invoiced in its current state';
  END IF;

  v_period_start := COALESCE(v_subscription.current_period_end, now());
  v_period_end := CASE v_plan.billing_interval
    WHEN 'monthly' THEN v_period_start + interval '1 month'
    WHEN 'termly' THEN v_period_start + interval '3 months'
    WHEN 'annually' THEN v_period_start + interval '1 year'
  END;

  SELECT id, invoice_number
    INTO v_invoice_id, v_invoice_number
  FROM public.subscription_invoices
  WHERE subscription_id = v_subscription.id
    AND period_start = v_period_start
    AND period_end = v_period_end;

  IF v_invoice_id IS NULL THEN
    v_invoice_number := 'REN-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 14));
    INSERT INTO public.subscription_invoices (
      school_id, subscription_id, invoice_number, amount_minor, currency_code,
      period_start, period_end, due_at, status
    ) VALUES (
      p_school_id, v_subscription.id, v_invoice_number, v_plan.amount_minor,
      v_plan.currency_code, v_period_start, v_period_end,
      v_period_start, 'issued'
    ) RETURNING id INTO v_invoice_id;

    INSERT INTO public.subscription_events (
      school_id, subscription_id, actor_auth_user_id, event_key,
      previous_status, new_status, reason, metadata
    ) VALUES (
      p_school_id, v_subscription.id, app_private.current_auth_uid(),
      'subscription.invoice_issued', v_subscription.status, v_subscription.status,
      'Subscription renewal invoice issued',
      jsonb_build_object('invoice_id', v_invoice_id, 'invoice_number', v_invoice_number)
    );
  END IF;

  RETURN QUERY
  SELECT i.id, i.invoice_number, i.amount_minor, i.currency_code::text,
         i.due_at, i.period_start, i.period_end
  FROM public.subscription_invoices AS i
  WHERE i.id = v_invoice_id;
END
$function$;
ALTER FUNCTION app_private.issue_subscription_invoice(uuid) OWNER TO rendo_function_owner;

CREATE OR REPLACE FUNCTION app_private.create_subscription_payment_attempt(
  p_school_id uuid,
  p_invoice_id uuid,
  p_tx_ref text,
  p_idempotency_key text
)
RETURNS TABLE (
  attempt_id uuid,
  tx_ref text,
  amount_minor bigint,
  currency_code text,
  invoice_number text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor_id uuid;
  v_invoice public.subscription_invoices%ROWTYPE;
  v_attempt public.platform_payment_attempts%ROWTYPE;
BEGIN
  v_actor_id := app_private.assert_actor_permission_and_mfa(p_school_id, 'subscriptions.manage', true);

  IF p_tx_ref IS NULL OR length(p_tx_ref) NOT BETWEEN 12 AND 120
     OR p_idempotency_key IS NULL OR length(p_idempotency_key) NOT BETWEEN 12 AND 120 THEN
    RAISE EXCEPTION 'invalid payment reference';
  END IF;

  SELECT * INTO v_invoice
  FROM public.subscription_invoices
  WHERE id = p_invoice_id AND school_id = p_school_id
  FOR UPDATE;
  IF NOT FOUND OR v_invoice.status NOT IN ('issued', 'overdue')
     OR v_invoice.amount_minor <= 0 THEN
    RAISE EXCEPTION 'unpaid subscription invoice unavailable';
  END IF;

  SELECT * INTO v_attempt
  FROM public.platform_payment_attempts
  WHERE school_id = p_school_id AND idempotency_key = p_idempotency_key;
  IF FOUND THEN
    IF v_attempt.invoice_id <> p_invoice_id THEN
      RAISE EXCEPTION 'idempotency key was already used for another invoice';
    END IF;
    IF v_attempt.status NOT IN ('created', 'pending') THEN
      RAISE EXCEPTION 'payment attempt is no longer payable; use a new idempotency key';
    END IF;
    RETURN QUERY
    SELECT v_attempt.id, v_attempt.tx_ref, v_attempt.amount_minor,
           v_attempt.currency_code::text, v_invoice.invoice_number;
    RETURN;
  END IF;

  SELECT * INTO v_attempt
  FROM public.platform_payment_attempts
  WHERE invoice_id = p_invoice_id AND status IN ('created', 'pending');
  IF FOUND THEN
    RETURN QUERY
    SELECT v_attempt.id, v_attempt.tx_ref, v_attempt.amount_minor,
           v_attempt.currency_code::text, v_invoice.invoice_number;
    RETURN;
  END IF;

  INSERT INTO public.platform_payment_attempts (
    school_id, invoice_id, provider_key, tx_ref, idempotency_key,
    amount_minor, currency_code, status, created_by_auth_user_id
  ) VALUES (
    p_school_id, p_invoice_id, 'flutterwave', p_tx_ref, p_idempotency_key,
    v_invoice.amount_minor, v_invoice.currency_code, 'created', app_private.current_auth_uid()
  ) RETURNING * INTO v_attempt;

  RETURN QUERY
  SELECT v_attempt.id, v_attempt.tx_ref, v_attempt.amount_minor,
         v_attempt.currency_code::text, v_invoice.invoice_number;
END
$function$;
ALTER FUNCTION app_private.create_subscription_payment_attempt(uuid, uuid, text, text)
  OWNER TO rendo_function_owner;

CREATE OR REPLACE FUNCTION app_private.attach_subscription_checkout(
  p_school_id uuid,
  p_attempt_id uuid,
  p_checkout_url text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor_id uuid;
BEGIN
  v_actor_id := app_private.assert_actor_permission_and_mfa(p_school_id, 'subscriptions.manage', true);
  IF p_checkout_url IS NULL
     OR p_checkout_url !~ '^https://checkout\.flutterwave\.com/v3/hosted/pay/' THEN
    RAISE EXCEPTION 'invalid Flutterwave checkout URL';
  END IF;

  UPDATE public.platform_payment_attempts
  SET checkout_url = p_checkout_url, status = 'pending', updated_at = now()
  WHERE id = p_attempt_id AND school_id = p_school_id AND status IN ('created', 'pending');
  IF NOT FOUND THEN RAISE EXCEPTION 'payment attempt unavailable'; END IF;
END
$function$;
ALTER FUNCTION app_private.attach_subscription_checkout(uuid, uuid, text) OWNER TO rendo_function_owner;

CREATE OR REPLACE FUNCTION app_private.get_subscription_payment_attempt_for_verification(p_tx_ref text)
RETURNS TABLE (
  attempt_id uuid,
  school_id uuid,
  invoice_id uuid,
  amount_minor bigint,
  currency_code text,
  status text,
  provider_key text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF current_setting('app.payment_worker', true) IS DISTINCT FROM 'true' THEN
    RAISE EXCEPTION 'payment worker context required' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT a.id, a.school_id, a.invoice_id, a.amount_minor,
         a.currency_code::text, a.status, a.provider_key
  FROM public.platform_payment_attempts AS a
  WHERE a.tx_ref = p_tx_ref
  LIMIT 1;
END
$function$;
ALTER FUNCTION app_private.get_subscription_payment_attempt_for_verification(text)
  OWNER TO rendo_function_owner;

CREATE OR REPLACE FUNCTION app_private.mark_subscription_payment_verified(
  p_tx_ref text,
  p_provider_transaction_id text,
  p_provider_event_id text,
  p_amount_minor bigint,
  p_currency_code text,
  p_payload_sha256 text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_attempt public.platform_payment_attempts%ROWTYPE;
  v_invoice public.subscription_invoices%ROWTYPE;
  v_subscription public.school_subscriptions%ROWTYPE;
  v_plan public.subscription_plans%ROWTYPE;
  v_payment_id uuid;
BEGIN
  IF current_setting('app.payment_worker', true) IS DISTINCT FROM 'true'
     OR current_setting('app.payment_provider_verified', true) IS DISTINCT FROM 'true'
     OR current_setting('app.payment_provider_key', true) IS DISTINCT FROM 'flutterwave' THEN
    RAISE EXCEPTION 'verified Flutterwave payment worker context required' USING ERRCODE = '42501';
  END IF;

  IF p_tx_ref IS NULL OR p_provider_transaction_id IS NULL OR p_provider_event_id IS NULL
     OR p_amount_minor IS NULL OR p_amount_minor <= 0
     OR p_currency_code IS NULL OR p_payload_sha256 !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'invalid verified payment data';
  END IF;

  SELECT * INTO v_attempt
  FROM public.platform_payment_attempts
  WHERE tx_ref = p_tx_ref AND provider_key = 'flutterwave'
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'payment attempt not found'; END IF;

  SELECT id INTO v_payment_id
  FROM public.platform_payments
  WHERE tx_ref = p_tx_ref
    AND provider_transaction_id = p_provider_transaction_id
    AND amount_minor = p_amount_minor
    AND currency_code = p_currency_code;
  IF v_payment_id IS NOT NULL THEN
    RETURN v_payment_id;
  END IF;
  IF EXISTS (SELECT 1 FROM public.platform_payments WHERE tx_ref = p_tx_ref) THEN
    RAISE EXCEPTION 'duplicate payment reference does not match the recorded transaction'
      USING ERRCODE = '23514';
  END IF;

  IF v_attempt.status <> 'pending'
     OR v_attempt.amount_minor <> p_amount_minor
     OR v_attempt.currency_code <> p_currency_code
     OR v_attempt.provider_transaction_id IS NOT NULL THEN
    RAISE EXCEPTION 'verified transaction does not match the payment attempt' USING ERRCODE = '23514';
  END IF;

  SELECT * INTO v_invoice
  FROM public.subscription_invoices
  WHERE id = v_attempt.invoice_id AND school_id = v_attempt.school_id
  FOR UPDATE;
  IF NOT FOUND OR v_invoice.status NOT IN ('issued', 'overdue')
     OR v_invoice.amount_minor <> p_amount_minor
     OR v_invoice.currency_code <> p_currency_code THEN
    RAISE EXCEPTION 'verified transaction does not match the invoice' USING ERRCODE = '23514';
  END IF;

  SELECT id INTO v_payment_id
  FROM public.platform_payments
  WHERE invoice_id = v_invoice.id;
  IF v_payment_id IS NOT NULL THEN
    RETURN v_payment_id;
  END IF;

  SELECT * INTO v_subscription
  FROM public.school_subscriptions
  WHERE id = v_invoice.subscription_id AND school_id = v_attempt.school_id
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'school subscription not found'; END IF;

  SELECT * INTO v_plan FROM public.subscription_plans WHERE id = v_subscription.plan_id;

  INSERT INTO public.platform_payment_events (
    provider_key, provider_event_id, tx_ref, event_key, payload_sha256, processed_at
  ) VALUES (
    'flutterwave', p_provider_event_id, p_tx_ref, 'charge.completed',
    p_payload_sha256, now()
  );

  UPDATE public.platform_payment_attempts
  SET status = 'successful',
      provider_transaction_id = p_provider_transaction_id,
      verified_at = now(),
      updated_at = now()
  WHERE id = v_attempt.id;

  INSERT INTO public.platform_payments (
    school_id, invoice_id, attempt_id, provider_key, provider_transaction_id,
    tx_ref, amount_minor, currency_code, paid_at
  ) VALUES (
    v_attempt.school_id, v_invoice.id, v_attempt.id, 'flutterwave',
    p_provider_transaction_id, p_tx_ref, p_amount_minor, p_currency_code, now()
  ) RETURNING id INTO v_payment_id;

  UPDATE public.subscription_invoices
  SET status = 'paid', paid_at = now()
  WHERE id = v_invoice.id;

  UPDATE public.school_subscriptions
  SET status = 'active',
      current_period_start = v_invoice.period_start,
      current_period_end = v_invoice.period_end,
      grace_ends_at = v_invoice.period_end + make_interval(days => v_plan.grace_days),
      read_only_until = v_invoice.period_end
        + make_interval(days => v_plan.grace_days + v_plan.read_only_days),
      cancelled_at = NULL,
      cancel_at_period_end = false,
      updated_at = now()
  WHERE id = v_subscription.id;

  INSERT INTO public.subscription_events (
    school_id, subscription_id, event_key, previous_status, new_status, reason, metadata
  ) VALUES (
    v_attempt.school_id, v_subscription.id, 'subscription.payment_verified',
    v_subscription.status, 'active', 'Flutterwave transaction verified server-side',
    jsonb_build_object(
      'invoice_id', v_invoice.id,
      'payment_id', v_payment_id,
      'provider_transaction_id', p_provider_transaction_id,
      'tx_ref', p_tx_ref,
      'amount_minor', p_amount_minor,
      'currency_code', p_currency_code
    )
  );

  RETURN v_payment_id;
END
$function$;
ALTER FUNCTION app_private.mark_subscription_payment_verified(text, text, text, bigint, text, text)
  OWNER TO rendo_function_owner;

CREATE OR REPLACE FUNCTION app_private.mark_subscription_payment_failed(
  p_tx_ref text,
  p_provider_transaction_id text,
  p_provider_event_id text,
  p_event_key text,
  p_payload_sha256 text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_attempt public.platform_payment_attempts%ROWTYPE;
BEGIN
  IF current_setting('app.payment_worker', true) IS DISTINCT FROM 'true'
     OR current_setting('app.payment_provider_verified', true) IS DISTINCT FROM 'true'
     OR current_setting('app.payment_provider_key', true) IS DISTINCT FROM 'flutterwave' THEN
    RAISE EXCEPTION 'verified Flutterwave payment worker context required' USING ERRCODE = '42501';
  END IF;
  IF p_event_key NOT IN ('charge.failed', 'charge.cancelled')
     OR p_tx_ref IS NULL OR p_provider_transaction_id IS NULL
     OR p_provider_event_id IS NULL
     OR p_payload_sha256 !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'invalid verified failed payment data';
  END IF;

  SELECT * INTO v_attempt
  FROM public.platform_payment_attempts
  WHERE tx_ref = p_tx_ref AND provider_key = 'flutterwave'
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'payment attempt not found'; END IF;
  IF v_attempt.status = 'successful' THEN
    RAISE EXCEPTION 'a successful payment cannot be marked failed' USING ERRCODE = '23514';
  END IF;
  IF v_attempt.status = 'failed'
     AND v_attempt.provider_transaction_id = p_provider_transaction_id THEN
    RETURN v_attempt.id;
  END IF;

  INSERT INTO public.platform_payment_events (
    provider_key, provider_event_id, tx_ref, event_key, payload_sha256, processed_at
  ) VALUES (
    'flutterwave', p_provider_event_id, p_tx_ref, p_event_key, p_payload_sha256, now()
  );

  UPDATE public.platform_payment_attempts
  SET status = 'failed',
      provider_transaction_id = p_provider_transaction_id,
      updated_at = now()
  WHERE id = v_attempt.id;

  RETURN v_attempt.id;
END
$function$;
ALTER FUNCTION app_private.mark_subscription_payment_failed(text, text, text, text, text)
  OWNER TO rendo_function_owner;

REVOKE ALL ON FUNCTION app_private.issue_subscription_invoice(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION app_private.create_subscription_payment_attempt(uuid, uuid, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION app_private.attach_subscription_checkout(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION app_private.get_subscription_payment_attempt_for_verification(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION app_private.mark_subscription_payment_verified(text, text, text, bigint, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION app_private.mark_subscription_payment_failed(text, text, text, text, text) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION app_private.issue_subscription_invoice(uuid) TO rendo_runtime;
GRANT EXECUTE ON FUNCTION app_private.create_subscription_payment_attempt(uuid, uuid, text, text) TO rendo_runtime;
GRANT EXECUTE ON FUNCTION app_private.attach_subscription_checkout(uuid, uuid, text) TO rendo_runtime;
GRANT EXECUTE ON FUNCTION app_private.get_subscription_payment_attempt_for_verification(text) TO rendo_runtime;
GRANT EXECUTE ON FUNCTION app_private.mark_subscription_payment_verified(text, text, text, bigint, text, text) TO rendo_runtime;
GRANT EXECUTE ON FUNCTION app_private.mark_subscription_payment_failed(text, text, text, text, text) TO rendo_runtime;
 THEN
    RAISE EXCEPTION 'invalid verified failed payment data';
  END IF;

  SELECT * INTO v_attempt
  FROM public.platform_payment_attempts
  WHERE tx_ref = p_tx_ref AND provider_key = 'flutterwave'
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'payment attempt not found'; END IF;
  IF v_attempt.status = 'successful' THEN
    RAISE EXCEPTION 'a successful payment cannot be marked failed' USING ERRCODE = '23514';
  END IF;
  IF v_attempt.status = 'failed'
     AND v_attempt.provider_transaction_id = p_provider_transaction_id THEN
    RETURN v_attempt.id;
  END IF;

  INSERT INTO public.platform_payment_events (
    provider_key, provider_event_id, tx_ref, event_key, payload_sha256, processed_at
  ) VALUES (
    'flutterwave', p_provider_event_id, p_tx_ref, p_event_key, p_payload_sha256, now()
  );

  UPDATE public.platform_payment_attempts
  SET status = 'failed',
      provider_transaction_id = p_provider_transaction_id,
      updated_at = now()
  WHERE id = v_attempt.id;

  RETURN v_attempt.id;
END
$function$;
ALTER FUNCTION app_private.mark_subscription_payment_failed(text, text, text, text, text)
  OWNER TO rendo_function_owner;

GRANT CREATE ON SCHEMA app_private TO rendo_function_owner;
REVOKE CREATE ON SCHEMA app_private FROM rendo_function_owner;

REVOKE ALL ON FUNCTION app_private.issue_subscription_invoice(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION app_private.create_subscription_payment_attempt(uuid, uuid, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION app_private.attach_subscription_checkout(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION app_private.get_subscription_payment_attempt_for_verification(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION app_private.mark_subscription_payment_verified(text, text, text, bigint, text, text) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION app_private.issue_subscription_invoice(uuid) TO rendo_runtime;
GRANT EXECUTE ON FUNCTION app_private.create_subscription_payment_attempt(uuid, uuid, text, text) TO rendo_runtime;
GRANT EXECUTE ON FUNCTION app_private.attach_subscription_checkout(uuid, uuid, text) TO rendo_runtime;
GRANT EXECUTE ON FUNCTION app_private.get_subscription_payment_attempt_for_verification(text) TO rendo_runtime;
GRANT EXECUTE ON FUNCTION app_private.mark_subscription_payment_verified(text, text, text, bigint, text, text) TO rendo_runtime;
