-- Qualify invoice columns that overlap RETURNS TABLE output variables.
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

  SELECT si.id, si.invoice_number
    INTO v_invoice_id, v_invoice_number
  FROM public.subscription_invoices AS si
  WHERE si.subscription_id = v_subscription.id
    AND si.period_start = v_period_start
    AND si.period_end = v_period_end;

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
