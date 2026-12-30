# Library catalogue and circulation

**Current code:** loan policy, checkout, renewal and return validation in `apps/web/src/modules/library/circulation.ts`; catalogue and loan persistence are not implemented.

## Scope
- Bibliographic title records separate from physical copies; ISBN, authors, publisher, subject/category, language, edition and shelf location.
- Copy barcode, accession number, acquisition, condition, availability and retirement.
- Checkout to eligible student/staff borrower; configurable active-loan and loan-period policy; copy-level concurrency lock to prevent double issue.
- Due dates use school timezone and calendar policy. Renewals respect limits and reservation queues; overdue, lost and damaged workflows retain history.
- Reservations/holds with queue order, expiry and pickup; notices for due/overdue/available holds.
- Optional fines are policy-controlled, transparent, waived with approval and never block access to unrelated education records.
- Inventory counts, stocktake, missing-copy report, circulation statistics and CSV/PDF exports.

## Security and acceptance
Permissions library.catalogue.manage, library.circulation.checkout, library.circulation.return, library.circulation.renew, library.circulation.manage, library.reports.read. School scope on every record, RLS and audit. A copy can have at most one open loan; checkout and return are transactional and idempotent. Preserve loan history when a copy is retired.
