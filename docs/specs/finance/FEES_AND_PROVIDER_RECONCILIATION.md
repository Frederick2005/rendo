# School fees, invoices and provider reconciliation

**Current code:** integer-unit invoice arithmetic, invoice validation, payment allocation validation and derived invoice states in `apps/web/src/modules/finance/ledger.ts`; no persistent ledger or payment-provider integration exists yet.

## Non-custodial payment design
Rendo records obligations and reconciles payment-provider transactions. The school selects a licensed payment provider and receives funds directly into its own provider/merchant account. Rendo must not hold, pool, transfer or custody school funds. Provider credentials are secret-managed server-side; no secret is sent to browsers.

## Functional scope
- Fee categories, fee schedules by class/academic year, optional student-specific charges, discounts, scholarships and approved waivers.
- Invoice generation with immutable issued lines, due dates, references, PDF/print receipt, credit notes and controlled voiding. Do not edit a posted invoice in place; issue adjustment records.
- Payment initiation through supported provider adapters; verify callbacks server-to-server (signature, timestamp, amount, currency, merchant and provider reference). Never trust browser success redirects.
- Idempotent provider event ingestion; pending/failed/succeeded/reversed states; reconciliation queue for unmatched or mismatched transactions.
- Allocation across invoices with same school, learner and currency; enforce payment amount and invoice balance limits transactionally. Support partial payments, overpayments as unapplied credit, refunds/reversals and receipt history.
- Expenses, categories, approval thresholds, attachments and cash/bank reconciliation. Keep cash/manual receipts clearly distinguished from provider-confirmed payments.
- Reports: learner balances, aged receivables, collection by class/fee type/provider, daily collection, expenses, discounts, reversals and reconciliation exceptions.

## Ledger invariants
Use integer minor units with explicit currency exponent metadata; do not use floating point for money. UGX is stored in whole shillings; other currencies must use their ISO minor-unit exponent. Every financial event is append-only; balances are derived from invoices, allocations, credits and reversals. No payment allocation until provider settlement is independently verified. Enforce unique provider transaction IDs and idempotency keys per provider/account. Every row is school-scoped with RLS and permission checks.

## Permissions
finance.fees.manage, finance.invoices.issue, finance.invoices.void, finance.payments.read, finance.payments.reconcile, finance.allocations.manage, finance.refunds.approve, finance.expenses.manage, finance.reports.read.

## Acceptance
- Duplicate callbacks never duplicate payments or receipts.
- Payment amount/currency/account mismatches go to exceptions, not learner balances.
- A reversal produces an auditable reversing event and restores the balance correctly.
- Rendo never becomes the funds custodian.
