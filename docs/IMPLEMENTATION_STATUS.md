# Rendo implementation status

Last updated: 30 December 2026

This is an evidence-based status ledger. A screen or specification is not proof that a production workflow is complete.

| Domain | Implemented in this branch | Still required before production |
|---|---|---|
| Tenant foundation | PostgreSQL tenant tables, membership/role/capability catalog, RLS policies and audit/outbox/idempotency foundations in migration 0001 | Production auth provider, trusted session-to-school resolver, runtime DB role configuration, verified integration tests and operational backup/restore |
| Student identity | Student lifecycle validation, generated school/year student numbers, atomic PostgreSQL counters, guardian and status-history tables in migration 0002 | Authenticated server services, live registration/search/detail UI, guardian CRUD, documents, import, class enrolment and E2E tests |
| Student ID cards | Template model and validation, school-scoped template/issue/event tables, version/issue immutability, one active card per learner, QR token-hash storage, card designer preview, local logo/photo preview, front/back print sheets | Persisted template editor, drag/resize layout designer, private object storage, live student data, server-side batch issuance, cryptographic QR token service and rate-limited verification endpoint, true PDF output, crop marks, duplex alignment, reprint/revoke workflows and browser/PDF integration tests |
| Academic structure | Academic year/term/class level/class/stream/subject/class-subject/enrolment schema, tenant RLS, date/capacity/state validation, status and class-transfer history, TypeScript validation and unit tests | Authenticated services, academic setup UI, class/stream allocation UI, year progression workflow, transfer approvals, timetable integration and E2E/concurrency tests |
| Admissions | Frontend workflow preview and competitor workflow research | Application persistence, configurable application forms, review/offer/acceptance state machine, document verification, conversion to student/enrolment, notifications and audit |
| Attendance | Frontend register preview and pure mark-entry domain work | Persisted daily/lesson registers, offline queue, approval/correction history, absence follow-up, reporting and tests |
| Assessments | Frontend marks-entry prototype and pure marks validation/summarization | Assessment configuration persistence, teacher assignment, grade scales, moderation, publication, report cards, imports/exports and audit |
| Finance | Frontend preview only; payment-provider and no-custody design documented | Fee structures, invoices, allocations, provider callbacks, reconciliation, receipts, reversals, expenses, permissions and accounting reports |
| Staff, HR, library, boarding, transport, inventory, communications, reporting | Frontend previews and research/specification work to varying degrees | Domain schemas, server services, authorization, workflows, integrations, audit, exports and automated tests |
| Competitor audit | Pinned Gibbon and Frappe Education repositories, repository inventories, selected workflow/source/test review and feature coverage mapping | Remaining modules, edge cases, extension ecosystems, deeper tests and final traceability review; audit is not exhaustive |

## Current implementation rules

- Keep all work on feat/core-foundation-and-competitor-research until the branch is reviewed.
- Apply migrations only to disposable CI databases until explicitly approved; do not apply them to production.
- Do not label previews as persisted production functionality.
- Never generate a replacement student number when reprinting an identity card.
- Do not encode student personal data in QR payloads.
- Before wiring live services, implement and verify authentication, trusted tenant context, permission checks and a database runtime role that cannot bypass RLS.
- For every domain, track migration, domain rules, server operations, UI, permissions, audit, tests and operational requirements separately.
