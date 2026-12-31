# Rendo — Claude Code implementation guide

> Status: working instructions for Claude Code. This guide is intentionally implementation-oriented. It does not mean the competitor audit is complete or that every feature described below already exists.

## 1. Product and engineering context

Rendo is a multi-tenant school management platform built by Mathyra Technologies Ltd. Uganda is the first market, with an architecture intended to support expansion across East Africa and Africa.

The repository is a typed TypeScript monorepo using the TanStack ecosystem (TanStack Start, Router, Table and Form), React, Vite, Tailwind and shadcn/ui. Before changing code, inspect the actual workspace manifests, current architecture and conventions; do not assume this summary overrides repository reality.

The platform must support small schools with limited computers as well as larger institutions. Mobile-first workflows, low-bandwidth operation, practical imports and assisted data capture are important. Do not make AI extraction a prerequisite for ordinary school operations.

## 2. Read these documents first

1. `docs/claude/REMAINING_FEATURES_HANDOFF.md` — execution order and acceptance criteria for features not yet built; use this to avoid duplicating prototypes.
2. `docs/IMPLEMENTATION_STATUS.md` — evidence-based built / incomplete / production-readiness ledger.
3. `docs/research/COMPETITOR_REPOSITORY_AUDIT.md` — pinned upstream repository inventory and audit method.
4. `docs/research/COMPETITOR_FEATURE_COVERAGE.md` — capability inventory, Rendo mapping, priorities and quality bar.
5. `docs/research/COMPETITOR_DEEP_AUDIT.md` — source-level workflow findings and verified behaviour from selected Gibbon and Frappe Education files.
6. `db/migrations/0001_core_tenant_foundation.sql` and `db/tests/0001_tenant_isolation.sql` — current provider-neutral tenant foundation and its intended security checks.
7. `docs/specs/students/ID_CARD_MANAGEMENT.md` — school-owned student ID card design, issuance, reprint, privacy and print requirements.
8. `docs/specs/academics/STRUCTURE_AND_ENROLMENT.md` — academic years, terms, class/stream structure, subject offerings and student enrolment history.
9. `docs/specs/admissions/APPLICANT_LIFECYCLE.md`, `docs/specs/attendance/REGISTER_AND_CORRECTIONS.md`, `docs/specs/finance/FEES_AND_PROVIDER_RECONCILIATION.md`, `docs/specs/staff/STAFF_RECORDS_LEAVE_AND_COVERAGE.md` and `docs/specs/library/CIRCULATION.md` — current module rules and implementation boundaries.
10. `docs/specs/timetable/SCHEDULING_AND_CONFLICTS.md` and `docs/specs/inventory/STOCK_LEDGER_AND_MOVEMENTS.md` — timetable and stock ledger foundations.
11. `docs/specs/communications/MESSAGING_AND_CONSENT.md`, `docs/specs/learning/ASSIGNMENTS_AND_SUBMISSIONS.md`, `docs/specs/behaviour/RESTRICTED_CASE_MANAGEMENT.md`, `docs/specs/transport/ROUTES_AND_LEARNER_ALLOCATIONS.md` and `docs/specs/boarding/ROOM_AND_BED_ALLOCATIONS.md` — new domain foundations and production gaps.
12. `docs/specs/platform/SUBSCRIPTIONS_AND_MODULE_ENTITLEMENTS.md` — subscription lifecycle and module gating rules.
13. `docs/specs/portals/GUARDIAN_AND_LEARNER_ACCESS.md` — ordinary guardian/learner portal sharing boundaries and privacy requirements.
14. `docs/specs/calendar/SCHOOL_CALENDAR_AND_EVENTS.md` — school calendar events, time rules and closure handling.
15. Relevant module source, tests and architecture docs in the repository.

Treat upstream findings as product research, not permission to copy source code, SQL schemas, assets, text or distinctive interface designs. Both audited upstream projects are GPL-licensed. Independently design and implement Rendo; obtain legal review before any reuse of upstream material.

## 3. Non-negotiable architecture rules

### Tenant isolation
- Every school-owned record must have an explicit tenant boundary, directly or through a rigorously enforced parent relationship.
- Derive the active school from a trusted authenticated server session/membership. Never trust a client-supplied school ID as authorization.
- Enforce tenant scope in server services and PostgreSQL RLS. RLS is defence in depth, not a substitute for application authorization.
- Test cross-school read, insert, update and delete attempts using a non-owner runtime database role without BYPASSRLS.
- Never expose service-role credentials or database secrets to browser code.
- Include tenant identity in unique constraints, idempotency keys, audit records, background jobs and cache keys where relevant.

### Identity and authorization
- Separate a human user account from their school memberships, school roles and permissions.
- A user may belong to multiple schools and may have different roles in each.
- Student identity has three separate values: immutable internal UUID, database-generated immutable school student number, and optional school admission number. Never treat these as interchangeable.
- Allocate human-readable student numbers only through the PostgreSQL school/year counter in migration `0002_student_records_and_ids.sql`; do not generate numbers in browser code or in competing application-server processes.
- Student ID format changes apply to future numbers only. Reprints and exports reuse the original number; they never allocate a replacement.
- Printable student cards and QR verification must not expose private student details or unauthenticated predictable record URLs. Read `docs/specs/students/ID_CARD_MANAGEMENT.md`; use opaque revocable QR tokens, immutable issue snapshots, versioned templates and reasoned reprints.
- Use stable permission/capability keys, not UI route names or numeric IDs.
- Check authorization on every server operation, including exports, file access, bulk actions and background-job initiation.
- Model platform operator permissions separately from school-level permissions. Avoid implicit super-admin bypasses.

### Data and workflow integrity
- Use typed domain services and server-side validation; client validation is only a usability layer.
- Put critical invariants in database constraints as well as service logic.
- Use transactions for operations that must succeed or fail together.
- For external providers, file processing and long-running bulk tasks, use durable jobs, idempotency, retries and explicit per-item outcomes.
- Record actor, tenant, action, target, timestamp and meaningful before/after context in auditable events. Do not log secrets or unnecessary sensitive student data.
- Preserve history for consequential changes such as enrolment, marks, attendance, payments and approvals.

### School data and safeguarding
- Minimize collected student data and restrict access by role and relationship.
- Treat medical, disability, safeguarding and counselling information as specially restricted data with separate permissions and audit trails.
- Never expose a student's record merely because a user knows an ID or URL.
- File uploads require type/size validation, safe storage, malware scanning strategy, tenant-scoped authorization and expiring download access.

## 4. Product workflow principles derived from competitor research

- Admissions application acceptance is not identical to confirmed student enrolment. Represent each state and any downstream enrolment failure explicitly.
- Annual school enrolment and course/subject registration are separate records and workflows.
- Bulk operations must report success/failure per learner or invoice, be retryable and avoid duplicate side effects.
- Attendance is a register with a header (class, date/session, responsible user, status) and learner-level entries; preserve corrections and approval history.
- Marks entry must distinguish numeric scores, absent, exempt and missing. Validate assessment membership, score range, grade scale, rounding and publication state on the server.
- Timetable scheduling must detect teacher, room and class/student cohort collisions, including concurrent edits.
- Invoicing, payer responsibility, payment attempts, provider transactions, allocations, refunds and receipts are distinct concepts.
- Rendo should not hold school funds in a Rendo-controlled wallet. Integrate licensed payment providers and support reconciliation; obtain Ugandan legal advice on applicable obligations.
- Communication dispatch should snapshot intended recipients and retain delivery outcomes per channel and recipient.
- Reports should be generated asynchronously where large, archived securely and distributed through scoped, expiring access links.
- Never treat an email being sent as proof that the recipient opened or downloaded an attachment.

## 5. Implementation workflow for Claude Code

For each feature:

1. Inspect existing route, module, shared packages, database schema, migrations, auth/session model and tests before editing.
2. Identify the user roles, tenant boundary, state machine, business invariants, audit events and external side effects.
3. Write or update a concise feature specification under `docs/specs/<domain>/<feature>.md` before broad implementation.
4. Implement the database migration and typed schema first, including constraints and indexes.
5. Implement server-side domain/service logic and authorization. Keep provider adapters behind interfaces.
6. Implement the UI using existing project conventions and shared components. Include loading, empty, validation, error, permission-denied and mobile states.
7. Add unit, integration and end-to-end tests. Include negative tests and cross-tenant tests for every school-owned feature.
8. Run the repository's actual formatting, lint, typecheck, unit, integration and build commands. Report the exact commands and results.
9. Update docs and the feature coverage ledger. Do not mark a feature complete until its acceptance criteria are met.
10. Summarize changed files, migration impact, test evidence, known gaps and any manual setup required.

Do not replace existing architecture just because another framework or library is familiar. Avoid large speculative rewrites. Preserve unrelated changes and inspect git status before editing.

## 6. Definition of done

A feature is not production-complete merely because a screen renders. It must have:

- A defined and tested data model/migration.
- Tenant-safe persistence and server authorization.
- Business rules and state transitions enforced server-side.
- Audit history for consequential changes.
- Robust handling of duplicates, concurrency, retries and partial failures.
- Accessible, responsive and low-bandwidth-aware UI.
- Import/export and reporting where the workflow requires them.
- Automated tests covering success, invalid input, permissions, tenant boundaries and edge cases.
- Updated documentation and no unresolved critical security issues.

Use explicit status labels: `planned`, `specified`, `in_progress`, `implemented`, `verified`. Never label a frontend mock or in-memory prototype as implemented production functionality.

## 7. Current known boundaries

- The marks-entry workspace is a frontend prototype with synthetic learners and in-memory state; it is not an official persisted marks system.
- The initial PostgreSQL tenant foundation migration exists, but must not be treated as production-verified until CI and disposable-database tests pass.
- No production authentication/session provider or trusted tenant-context implementation should be assumed unless it is present in the current repository.
- The competitor audit is ongoing. The deep-audit document records reviewed files and explicitly notes incomplete areas. Do not claim exhaustive source or test coverage.

## 8. How to use the research

Use the feature coverage ledger to decide what capabilities Rendo needs. Use the deep audit to understand selected upstream workflow semantics and failure modes. Then design Rendo's own domain model and UX, taking Uganda's operating environment into account. Do not reproduce upstream implementation details.

For every major domain, produce a traceability table connecting:
- Competitor capability / observed workflow
- Rendo product requirement
- Rendo domain entities and state transitions
- Roles and permission keys
- UI route and interaction
- Server operation/API
- Migration and constraints
- Tests and acceptance criteria
- Implementation status

Keep the traceability evidence concrete and link to repository paths.
