-- Verified terminal failures free the invoice for a new idempotent attempt.
GRANT CREATE ON SCHEMA app_private TO rendo_function_owner;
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
     OR p_provider_event_id IS NULL OR p_payload_sha256 !~ '^[0-9a-f]{64}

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
REVOKE CREATE ON SCHEMA app_private FROM rendo_function_owner;
REVOKE ALL ON FUNCTION app_private.mark_subscription_payment_failed(text, text, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION app_private.mark_subscription_payment_failed(text, text, text, text, text) TO rendo_runtime;
