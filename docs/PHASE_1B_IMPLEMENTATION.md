# Phase 1b implementation status

This document records the Phase 1b work added to the open Phase 1a pull request. The implementation remains unmerged and requires the independent Claude audit.

## Included

### School modules and entitlements
- Subscription plans have module entitlements.
- Each school has per-module enabled state.
- Core modules cannot be disabled.
- Optional modules cannot be enabled unless the current plan includes them.
- Module dependencies are enforced in the database.
- Module changes require an active school owner, matching school context, AAL2 and two recently attested TOTP authenticators.
- Public demo visitors can read the synthetic schools' module state; they cannot mutate it.

### Subscription lifecycle and billing
- Trial, active, past-due, read-only, suspended and cancelled states are represented.
- Trial access ends at the configured trial end.
- Active and past-due access is bounded by the billing period and explicit grace end.
- Suspended, read-only and cancelled subscriptions do not grant module access.
- Full data export requests remain available to authorized school owners when subscription access is restricted.
- Subscription invoices are generated from database-owned plan prices.
- Payment attempts are idempotent per invoice.
- Only a provider-verified successful transaction can mark an invoice paid and extend the subscription.
- Provider-verified failed/cancelled attempts are recorded and permit a new attempt.
- Duplicate webhooks are idempotent and mismatched replays are rejected.

### Flutterwave integration
- Server-only hosted checkout for UGX.
- Card and Uganda Mobile Money checkout options.
- Webhook signature validation using the configured server-side webhook hash.
- Transaction verification is fetched from Flutterwave before the database records payment.
- Amount, currency, transaction reference and provider transaction ID are checked against the invoice attempt.
- The browser receives only the hosted checkout URL; no provider secret is sent to the client.
- Live payments are blocked unless `PAYMENTS_LIVE_ENABLED=true` and live credentials are deliberately configured.

### Support access
- Platform support users request access; they do not receive standing school membership.
- A school owner approves or revokes access with AAL2 and two TOTP authenticators.
- A support user cannot approve their own request and cannot have active membership in the school being accessed.
- Grants are read-only and limited to a maximum of four hours.
- Only the implemented `school.read` and `students.read` scopes are available.
- The support read functions write audit events in the same transaction as the read.

### Data exports
- School owners can request a full export with AAL2 and two TOTP authenticators.
- Platform-owner approval is required before release.
- Export metadata, checksums, expiry and lifecycle events are stored.
- The `school-exports` storage bucket is private.
- Export generation, signed-download delivery and retention cleanup remain to be completed.

### Platform owner bootstrap
- A platform owner is created through a two-person request/approval workflow.
- Requester, target and approver must be three distinct identities.
- Both requester and approver require AAL2 and two recently attested TOTP authenticators.
- The initial owner is not self-created through public signup.

### Public synthetic demo
- The five demo schools and 5,000 synthetic learners remain in the temporary Supabase test project.
- Public demo APIs expose only the demo school records, module state and safe subscription summary.
- Public demo RPCs use SECURITY INVOKER and column-scoped grants/RLS.
- Public demo data is read-only; all mutations remain authenticated and membership-scoped.
- No real learner or school information is used.

## Payment boundary

This payment integration covers **Rendo subscription invoices only**. It does not implement school-fee collections, does not create a school-held wallet, and does not route school money through Mathyra.

## Current configuration

- The hosted test project has the `trial` and `demo` plans at zero price.
- No paid plan prices have been selected or configured.
- No Flutterwave credentials have been configured.
- `FLW_ENVIRONMENT` defaults to `test`.
- `PAYMENTS_LIVE_ENABLED` defaults to `false`.
- No live payment has been attempted or processed.

## Remaining completion work

1. Configure Flutterwave test credentials and perform an end-to-end test-mode checkout/webhook smoke test.
2. Add a platform-owner UI for plan pricing and plan entitlement management; the database plan catalog is currently server-controlled.
3. Build the export worker, checksum verification, signed-download endpoint and expiry cleanup.
4. Add full browser journeys for sign-in, MFA, module changes, billing checkout, support approvals and export requests.
5. Review all changes together in PR #15. Do not merge before Claude and founder review.

## Verification

The temporary hosted Supabase project has applied the Phase 1b migrations. Its Supabase security advisor reports zero security lints. Hosted demo module and subscription RPCs were exercised under the `anon` role and returned only the five synthetic demo tenants' permitted data.

GitHub Actions is responsible for the fresh local Supabase reset, SQL security assertions, real local PostgREST checks and app build/type/lint/test checks. Do not report these as passed until the latest run for the final commit has completed successfully.
