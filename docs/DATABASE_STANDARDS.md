# Database standards

- PostgreSQL is the system of record. Drizzle plus committed, versioned SQL migrations.
- SQL migrations are authoritative; never rely only on manual console edits.
- Use foreign keys, unique/check constraints and transactions.
- Store timestamps in UTC; render in school/user timezone.
- Use dates for birthdays and calendar dates, not timestamps.
- Use opaque identifiers consistently; IDs are never authorization secrets.
- Store money as integer minor units or exact numeric values with explicit currency; never floating point.
- Every tenant-owned table has `school_id NOT NULL`, tenant-scoped indexes and tenant-scoped uniqueness.
- Where practical, composite foreign keys must prevent referencing another school's records.
- RLS policies are created and reviewed in migrations.

## Lifecycle
Archive/deactivate records where history matters. Do not hard-delete official academic or financial history to simplify a UI. Define retention and lawful erasure workflows; consider backups and audit requirements.

## Finance
Separate fee catalogue, charges, invoices, payment intents, verified provider transactions, allocations, receipts and reversals. Verify provider status/signature; use idempotency and unique provider references. Never edit an issued receipt in place; create a reversal/adjustment. Mathyra does not hold school money.

## Audit
Capture actor, tenant, action, resource, timestamp, request ID, outcome and reason/approval where relevant. Avoid full sensitive record copies, passwords, tokens or secrets. Normal application roles cannot update/delete audit history.

## Migration checklist
Named ordered migration; indexes/constraints/RLS included; safe clean-database run; locking impact considered; rollback notes; tested on empty DB and representative data for risky changes. Never edit an already-applied shared migration.

## Classification
Public, internal, confidential school business, restricted personal data. Learner records, guardian contacts, identity documents and credentials are restricted: least privilege, encryption, careful logging and controlled exports.
