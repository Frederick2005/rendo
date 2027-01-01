# Subscription billing runbook

## Scope

This integration collects **Rendo subscription payments only**. It is not a school-fee collection system and does not hold school funds.

The initial provider is Flutterwave for Uganda Shillings (UGX). Hosted checkout currently offers card and Uganda Mobile Money options.

## Current safe defaults

- `FLW_ENVIRONMENT=test`
- `PAYMENTS_LIVE_ENABLED=false`
- No provider credentials are committed.
- No provider credentials are currently configured in the temporary Supabase test project.
- The demo and trial plans are zero-priced. No subscription invoice is due for the demo schools.

Do not enable live mode as part of development or CI.

## Server environment variables

Set these only in the server deployment's secret manager:

- `APP_BASE_URL`: canonical HTTPS application origin used for the provider callback.
- `FLW_ENVIRONMENT=test`: keep test mode for development.
- `FLW_SECRET_KEY`: Flutterwave test secret key.
- `FLW_SECRET_HASH`: webhook verification hash from the Flutterwave dashboard.
- `PAYMENTS_LIVE_ENABLED=false`: explicit live-payment kill switch.

Never prefix Flutterwave secrets with `VITE_`, `NEXT_PUBLIC_` or `PUBLIC_`. Never place them in browser configuration, commit them, or print them in logs.

## Provider configuration

1. Create or use a Flutterwave test account.
2. Copy the test secret key and webhook secret hash into the server secret manager.
3. Set `APP_BASE_URL` to the deployed test environment's HTTPS origin.
4. Configure the provider webhook URL as:

   `https://<your-test-domain>/api/payments/flutterwave/webhook`

5. Configure the hosted checkout callback as the same application's:

   `/api/payments/flutterwave/callback`

6. Use a UGX test invoice and complete a test card or Uganda Mobile Money transaction.
7. Confirm that the callback and webhook both verify the transaction through Flutterwave's transaction verification API.
8. Confirm that the invoice changes to `paid`, the attempt changes to `successful`, the payment ledger row is created once, and the subscription period is extended once.
9. Replay the webhook and confirm it is idempotent.
10. Test a failed/cancelled payment and confirm the attempt is marked failed and a new attempt can be created.

## Security behavior

- The webhook must present the configured `verif-hash` header.
- The server independently fetches the transaction verification result from Flutterwave.
- The server compares provider transaction ID, transaction reference, amount and currency with the stored attempt and invoice.
- A webhook payload alone never marks an invoice paid.
- Database settlement runs through the restricted server runtime and a transaction-local payment-worker context.
- The browser never receives the Flutterwave secret key or webhook hash.
- Payment records and subscription events are committed in one database transaction.
- Duplicate transaction notifications are idempotent; a replay with mismatched transaction identity or amount is rejected.

## Plan pricing

The database stores plan price, currency, billing interval, trial and grace settings. The demo and trial plans are currently zero-priced. No paid plan price has been approved.

A platform-owner plan-pricing UI is not yet implemented. Do not invent or change production prices during test setup. The founder must approve plan prices and entitlements before a paid subscription is offered.

## Live mode gate

Live mode remains disabled. Do not set `PAYMENTS_LIVE_ENABLED=true` or use live credentials until the founder explicitly approves:
- production plan prices and billing terms;
- successful test-mode checkout and webhook verification;
- refund, dispute, reconciliation and failed-payment runbooks;
- monitoring and operational ownership;
- final security review and production secret provisioning.

## School fees

School fee collections are outside this Phase 1b subscription flow. A future school-fee integration must settle directly to the school's configured provider account and must not route or hold school funds through Mathyra.
