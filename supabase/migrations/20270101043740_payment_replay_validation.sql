-- A replay of the same provider transaction is idempotent only when all
-- verified transaction identity and amount fields match the stored payment.
GRANT CREATE ON SCHEMA app_private TO rendo_function_owner;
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
REVOKE CREATE ON SCHEMA app_private FROM rendo_function_owner;
