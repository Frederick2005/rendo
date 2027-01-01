DROP INDEX IF EXISTS public.platform_payment_attempts_one_open_per_invoice;
CREATE UNIQUE INDEX platform_payment_attempts_one_open_per_invoice
  ON public.platform_payment_attempts (invoice_id)
  WHERE status IN ('created', 'pending');
