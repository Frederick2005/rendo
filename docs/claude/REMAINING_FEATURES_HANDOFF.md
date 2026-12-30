# Claude Code handoff: remaining Rendo implementation backlog

**Purpose:** this document is the execution queue for work that is not yet complete. Read it together with `docs/IMPLEMENTATION_STATUS.md`, the relevant domain specification, and the current source. Do not rebuild existing foundations. Do not treat mock data or preview screens as persisted features.

**Current working branch:** `feat/core-foundation-and-competitor-research`. Preserve existing changes and keep work on this branch until the owner chooses otherwise.

## 0. First inspect, then implement

Before coding:
1. Read `docs/claude/README.md`, `docs/IMPLEMENTATION_STATUS.md`, the feature spec for the target module, current migrations and tests.
2. Inspect the actual route tree, package scripts, server function conventions, database client, auth/session implementation, RLS roles, UI components and current uncommitted state. Do not invent a second architecture.
3. Run the existing checks and record baseline failures before changing anything.
4. Build a dependency map. Student identity and academic enrolment are shared dependencies; never duplicate student, guardian, class or school records inside a feature module.
5. Implement one vertical slice at a time: migration → domain rules → server operations → authorization → UI → audit/outbox → unit/integration/E2E tests → docs.
6. Update `docs/IMPLEMENTATION_STATUS.md` only when code and tests actually support the status claimed.

## 1. Security and application runtime — blocking dependency for live modules

The database migrations currently describe tenant isolation, but a secure production runtime must be proven before connecting real school records.

- Implement authentication and session lifecycle using the selected provider; support school membership selection and multiple school memberships.
- Derive school and user IDs from verified server session context. Never trust `school_id`, role, permission, user ID or tenant claims supplied by the browser.
- Create a non-owner database runtime role that cannot bypass RLS. Verify connection pooling does not leak session tenant context between requests.
- Centralize authorization: capability check, school membership, resource ownership and record-level scope. Deny by default.
- Add CSRF/origin protection where relevant, rate limits, input validation, secure cookie/session settings, secrets management and upload authorization.
- Add audit event helpers and transactional outbox/idempotency helpers. Do not send email/SMS or call providers inside a DB transaction.
- Add backup, restore, retention, export, deletion/legal-hold and incident-response procedures.
- Test cross-tenant access with two real test schools for every domain, including list, detail, search, update, export and file access.

**Do not** connect frontend preview data to production tables until these controls are tested.

## 2. Student records, academic structure and ID cards

Read `docs/specs/students/README.md`, `docs/specs/students/ID_CARD_MANAGEMENT.md` and `docs/specs/academics/STRUCTURE_AND_ENROLMENT.md`. Reuse the student record/ID modules and migrations 0002–0004; do not create a second learner identity or student-number generator.

Finish:
- Trusted server operations for student create/read/update/archive, guardian links, lifecycle transitions, search, pagination, imports and document access.
- Registration and profile UI connected to persistent data; duplicate detection and safe bulk import with preview, per-row errors and idempotent retry.
- Academic setup UI for years, terms, levels, classes, streams, subjects and class-subject offerings.
- Enrolment and class-allocation UI; capacity-safe placement, dated transfer reason/approval, roll numbers, promotion/progression and historical year views.
- Student ID card template editor with school branding, front/back layouts, field visibility, positioning, sizing, preview and version history.
- Batch issue and individual issue from the authoritative student roster. Keep an immutable issue snapshot and record issuer/time/template version.
- Private student photo/logo storage with signed, authorized upload/download. Validate file type/size and strip unsafe metadata where appropriate.
- Secure QR verification using opaque random tokens; store only token hashes, support revocation/rotation, rate-limit lookups and return only minimal verification data. Never put names, dates of birth, class or guardian details in QR contents.
- PDF generation with exact card dimensions, selectable layouts, crop marks, duplex alignment, batch sorting, print preview and print logs.
- Reprint must preserve student number and record reason, actor, date and prior issue. Lost/revoked/replaced cards must remain auditable.

Tests: duplicate student/admission number, concurrent student-number generation, guardian tenant boundaries, class-capacity race, transfer history, template version snapshot, batch issue idempotency, QR token privacy/revocation, reprint/revoke and PDF dimensions.

## 3. Academic progression and timetable foundations

Academic schema and base enrolment rules exist, but no complete academic setup or progression UI exists. Reuse migration 0004 and `apps/web/src/modules/academics/structure.ts`.

Finish:
- Setup screens for year, term, level, class, stream, subject and class-subject configuration.
- Year rollover wizard: copy forward structure, review promotions/repeats/transfers, preserve source-year enrolments, preview affected learners and require authorized confirmation.
- Promotion decisions per learner with reason and audit; do not overwrite previous academic records.
- Timetable integration: class/teacher/room/subject/period conflicts, timetable versions and publication. The pure validation foundation is in `apps/web/src/modules/timetable/schedule.ts`; read `docs/specs/timetable/SCHEDULING_AND_CONFLICTS.md`. Persisted scheduling and atomic publication remain to be built.
- Validate term overlap policy and active term boundaries, plus class/stream changes against attendance and assessment history.

Tests: year rollover dry-run, duplicate enrolment, promotion idempotency, history preservation, term boundary rules and cross-school integrity.

## 4. Admissions — next vertical slice

Read `docs/specs/admissions/APPLICANT_LIFECYCLE.md` and reuse `apps/web/src/modules/admissions/workflow.ts`.

Build:
- Database-backed application cycles, application form definitions/fields, applications, guardian contacts, private documents, reviewer assignments, comments, interviews, decisions, offers and append-only events.
- Public application route with school-specific branded form, validation, save/resume, consent, rate limiting, spam controls and private document upload.
- Registrar workflow for triage, duplicate matching, document checklist, interview, waitlist, offer, acceptance/decline and rejection.
- Database-generated application number unique per school/cycle.
- Transactional accepted-applicant conversion to the existing student and academic enrolment records. Use the existing student-number allocator; enforce idempotency and one conversion per applicant.
- Notification outbox for submitted, missing document, interview, offer, expiry and decision notices.
- Role-based UI for registrar, headteacher and school owner; applicant-facing status view that reveals no internal notes.

Tests: invalid transitions, offer expiry, duplicate application number, concurrent conversion, private document authorization, RLS and notification idempotency.

## 5. Attendance — daily and lesson registers

Read `docs/specs/attendance/REGISTER_AND_CORRECTIONS.md` and reuse `apps/web/src/modules/attendance/register.ts`.

Build:
- Daily class register and timetable-linked lesson register; derive rosters from effective student enrolments and teacher assignments.
- Persist sessions, one learner mark per session, status, arrival time, note, actor and timestamps.
- Teacher mobile capture, bulk present action, fast absent/late/excused edits, save draft and submit.
- Offline queue with stable idempotency keys, retry state and conflict screen. A retry must not duplicate records; an offline change must not silently overwrite an approved mark.
- Approval/return and reasoned correction request workflow; append-only before/after history; privileged reopen with reason.
- Student, class, day, lesson and term attendance reports; configurable absence thresholds and parent alerts.
- Never treat missing marks as absent or zero. Excused learners are excluded from the attendance rate denominator. Distinguish lesson attendance from daily attendance to avoid double-counting.

Tests: concurrent writes, offline retries, timetable assignment authorization, roster snapshots, correction history, locking, timezone/day boundaries, RLS and reports.

## 6. Assessments and reporting

Reuse `apps/web/src/modules/assessments/marks-entry.ts`; inspect its current tests before extending.

Build:
- Assessment periods, assessment types, grade scales, subject/class/teacher assignments, weighting, rubrics, mark columns and moderation rules.
- Teacher mark entry from the enrolled class/subject roster, keyboard-friendly bulk grid, draft autosave and import validation.
- Score, absent, exempt and missing states remain distinct. Missing must never silently become zero.
- Submit → moderation/return → approval → publication. Publication creates immutable versioned results; corrections after publication require authorized amendment and audit.
- Grade calculation with school-configured grade boundaries, weighted averages and explicit rounding policy. Support lower-secondary and upper-secondary grading configurations without hard-coding one national scheme.
- Report-card generation, PDF/print, term summaries, transcript/history, parent/student visibility and bulk exports.
- Data quality checks for missing subjects, duplicate entries, invalid weights and incomplete class rosters.

Tests: boundary scores, rounding, weighted averages, grade-scale versioning, moderation permissions, immutable published results, imports and report consistency.

## 7. Finance — non-custodial school finance

Read `docs/specs/finance/FEES_AND_PROVIDER_RECONCILIATION.md` and reuse `apps/web/src/modules/finance/ledger.ts`.

Build:
- Fee categories, class/year fee schedules, student-specific charges, discounts, scholarships, waivers and approval limits.
- Invoice issue, immutable invoice lines, due dates, printable receipts, credit notes and controlled void/reversal.
- Provider adapter interface for licensed payment providers. Funds go directly to the school's merchant account; Rendo must not hold funds.
- Verify callbacks server-to-server (signature, timestamp, merchant/account, amount, currency and provider transaction reference). Browser redirect is never proof of payment.
- Idempotent webhook inbox, payment status, reconciliation exceptions, allocations, unapplied credit, reversal/refund records and receipts.
- Expenses, purchase approvals, attachments, petty cash/manual receipt controls, bank/provider reconciliation and financial reports.
- Currency metadata and integer minor-unit arithmetic. No floating-point money and no silent invoice edits.

Tests: duplicate callback, spoofed callback, wrong merchant/currency/amount, partial payment, overpayment, multiple invoices, reversal, void, RLS and report reconciliation.

## 8. Staff, HR and payroll

Read `docs/specs/staff/STAFF_RECORDS_LEAVE_AND_COVERAGE.md` and reuse `apps/web/src/modules/staff/leave.ts`.

Build staff directory, contracts, roles, departments, qualifications, documents, recruitment, onboarding/offboarding, leave types and calendar-aware working-day balance. Add approval, cover assignment and timetable substitution. Add payroll as a separately permissioned module with maintained, dated statutory configuration; do not hard-code tax assumptions without authoritative current sources. Preserve payroll and audit history after offboarding.

Tests: overlapping leave, concurrent balance reservation, school holidays, approver separation, cover conflicts, offboarding access revocation and private document access.

## 9. Library

Read `docs/specs/library/CIRCULATION.md` and reuse `apps/web/src/modules/library/circulation.ts`.

Build title catalogue separate from physical copies, accession/barcodes, shelving, acquisitions, checkout, renewals, returns, holds, notices, lost/damaged/retired copies, optional fines/waivers and stocktakes. Lock copy records transactionally during checkout to prevent double issue.

Tests: copy double-issue race, borrower limits, holds order/expiry, renewals, return history, retired copies and school isolation.

## 10. Other modules still to design and implement

### Timetable and cover
- School calendar event validation and closure lookup exist in `apps/web/src/modules/calendar/events.ts`; read `docs/specs/calendar/SCHOOL_CALENDAR_AND_EVENTS.md`. It handles all-day/timed events and published holidays/closures.
- Academic-year timetable versions, periods, rooms, teacher/class/subject/stream assignments, rotation days, breaks and persisted school calendars.
- Conflict detection across teacher, room, class and student subject combinations; substitutions and cover.
- Publish versions to teacher/student/parent portals; preserve old versions for audit.

### Communications
- Consent-aware message domain rules exist in `apps/web/src/modules/communications/messaging.ts`; read `docs/specs/communications/MESSAGING_AND_CONSENT.md`.
- Complete persistent templates, recipient preferences/consent history, trusted server-side audience resolution, outbox/provider adapters, retries, receipts, rate limits, quiet-hours scheduling and delivery UI. Never accept arbitrary recipient addresses from the browser.

### Behaviour, safeguarding and individual needs
- Restricted case lifecycle/access-level rules exist in `apps/web/src/modules/behaviour/case-management.ts`; read `docs/specs/behaviour/RESTRICTED_CASE_MANAGEMENT.md`.
- Build restricted persistence, server-side capability checks for every query/export/file, append-only audit, escalation, secure notifications and retention/legal-hold policy.
- Individual support plan rules exist in `apps/web/src/modules/individual-needs/support-plans.ts`; read `docs/specs/individual-needs/SUPPORT_PLANS_AND_ACCOMMODATIONS.md`. Build persistent restricted records, server authorization, audit history, consent, review reminders and private file access.
- Sensitive medical/safeguarding data must not appear in ordinary dashboard analytics or broad staff exports.

### Learning and assignments
- Assignment, sequential attempt, late-work and grading validation exist in `apps/web/src/modules/learning/assignments.ts`; read `docs/specs/learning/ASSIGNMENTS_AND_SUBMISSIONS.md`.
- Build learning resources, private uploads, trusted class roster resolution, immutable submission versions, feedback history, offline retry, rubric support and learner/teacher UI.
- Keep learning activity separate from formal marks/report-card records unless a deliberate audited integration is designed.

### Inventory and procurement
- Stock movement rules exist in `apps/web/src/modules/inventory/stock-ledger.ts`; purchase order and partial goods receipt rules exist in `apps/web/src/modules/inventory/procurement.ts`. Read `docs/specs/inventory/STOCK_LEDGER_AND_MOVEMENTS.md`. These validate single school/item/store scope, integer base units, idempotency, non-negative balances, order lifecycle, partial receipts and over-receipt prevention.
- Build persistent item catalogue, unit conversions, stores, suppliers, PO/receipt records, issue/return, reorder thresholds, asset registers, depreciation policy and audit.
- Add atomic paired transfers and concurrency-safe stock posting. Do not edit historical movements; correct them with audited compensating movements.

### Transport
- Route/stop/capacity and learner allocation rules exist in `apps/web/src/modules/transport/routes.ts`; read `docs/specs/transport/ROUTES_AND_LEARNER_ALLOCATIONS.md`.
- Add vehicle/driver records and verification, enforce one active learner allocation across routes per school/year, and build trip registers, attendance, incidents, maintenance, inspections and guardian-authorized emergency contacts.
- Restrict live location/child transport data to authorized staff and linked guardians; minimize retention and support offline trip capture.

### Boarding and facilities
- Room/bed capacity, date-range and overlapping learner allocation rules exist in `apps/web/src/modules/boarding/allocations.ts`; read `docs/specs/boarding/ROOM_AND_BED_ALLOCATIONS.md`.
- Build persistent houses, dormitories, rooms/beds, check-in/out, leave passes, roll calls, incidents, meals and maintenance.
- Add concurrency-safe allocation, preserve historical occupancy and enforce restricted staff/guardian access.

### Facilities and bookings
- Facility booking interval/conflict and lifecycle rules exist in `apps/web/src/modules/facilities/bookings.ts`; read `docs/specs/facilities/BOOKINGS_AND_CAPACITY.md`.
- Build facility inventory, maintenance windows, recurring bookings, equipment reservations, transactional conflict prevention, permissions, audit and calendar UI.

### Reports and analytics
- Permission-aware reports with date/class/year filters, CSV/PDF exports, scheduled reports and report definitions.
- Aggregate queries must respect tenant scope and sensitive-data restrictions; no cross-school leakage.
- Reconcile every financial/academic report to underlying transactional records.

### Portals and integrations
- Ordinary guardian/learner resource access rules exist in `apps/web/src/modules/portals/access-policy.ts`; read `docs/specs/portals/GUARDIAN_AND_LEARNER_ACCESS.md`. The policy requires verified guardian links, published resources and denies behaviour/support/medical records from ordinary portals.
- Build authentication/session integration, persistent guardian verification and revocation, server-side enforcement for every query/export/file, and parent/student portal UI.
- Parent/student portal views must remain scoped to verified relationships and published data.
- UNEB/Ministry EMIS imports/exports only against verified current specifications; build mapping, preview, validation, error reports and test environment adapters before claiming integration.
- Bulk import/export with dry run, duplicate resolution, row-level errors, rollback or compensating action and audit.

### Platform operations
- Subscription and module-entitlement evaluation exists in `apps/web/src/modules/platform/subscriptions.ts`; read `docs/specs/platform/SUBSCRIPTIONS_AND_MODULE_ENTITLEMENTS.md`. It covers trial, active billing window, past-due grace, suspended/cancelled states and per-module effective periods.
- Build persistent plans/subscriptions, provider billing, school onboarding, server-side module gating, data export after suspension/cancellation, health/usage metrics and audit.
- Support access must be visible, explicitly consented, scoped, time-limited and logged; no silent impersonation.

## 11. Definition of done for every module

A module is not complete because it has a route, a mock dashboard or a TypeScript validator. Mark it complete only when all applicable items are implemented and tested:

- [ ] Data model and migration with indexes, constraints and tenant RLS.
- [ ] Server-side service functions; school/user context derived from verified session.
- [ ] Capability and record-level authorization on every operation.
- [ ] Transactional invariants, idempotency and concurrency protection.
- [ ] Append-only audit/history for consequential changes.
- [ ] Outbox for external notifications/provider callbacks.
- [ ] Functional UI with loading, empty, error, validation and permission-denied states.
- [ ] Accessible keyboard/mobile workflows and low-bandwidth behaviour.
- [ ] Unit, integration, cross-tenant, concurrency and E2E tests as applicable.
- [ ] Import/export, operational backup/restore and data-retention notes.
- [ ] Updated spec, implementation ledger and user-facing help.

## 12. Working rules

- Do not copy GPL source code, SQL schemas, assets, strings or distinctive UI from Gibbon/Frappe. Use findings as functional research and implement independently.
- Do not create fake sample records in production or present demo figures as live metrics.
- Do not add dependencies without checking current package versions, peer compatibility and bundle impact.
- Preserve existing route conventions, design system, manifests, migrations and user changes. No broad rewrites.
- Add migrations in sequence; CI uses a disposable database. Never apply to production without explicit approval.
- Keep student number allocation database-authoritative and immutable. Reprinting an ID card does not create a new student number.
- Keep payment funds with the school's licensed provider; Rendo is a software/data integration layer.
- Update the implementation ledger after each verified vertical slice. State precisely what is still a preview or prototype.



### Student lifecycle preview update (30 December 2026)

The Students module now exposes tabs for All students, Profiles, Enrolment, Guardians, Class allocation, Documents and Progression. Profile preview displays the immutable generated student number separately from the optional admission number. Guardian preview supports multiple linked contacts and independent academic/finance update preferences with a single primary-contact choice. Enrolment history keeps year/class placements as separate records. A proposed class placement is appended as Proposed and does not close the current placement before approval. Document status and progression recommendations are preview-only; no private files are uploaded and no official student state changes.

The student create form now distinguishes optional admission number and uses date, sex, relationship, class/stream and telephone controls. These are demonstration forms backed by React state; they are not connected to the database or authenticated APIs. The profile preview also applies the shared lifecycle transition rules, requires a reason, and requires a leaving date for withdrawal/graduation. The current enrolment remains active while a new class placement is only proposed. The registrar's Class allocation navigation item routes into the same student placement workflow. The ID-card front preview now reflects the configured school logo/name and selected learner's academic year, but its sample roster remains a separate demo fixture until both screens use a shared authenticated student query.

## 13. Current frontend preview coverage and next UI work

The owner role currently exposes School profile, Approvals, Admissions, Students, Student ID cards, Staff & payroll, Academics, Learning, Timetable, Attendance, Examinations, Finance, Communication, Library, Transport, Boarding, Behaviour, Individual needs, School calendar, Facilities, Inventory, Reports and Settings. Other role-specific workspaces are available through the role switcher and their own navigation.

Existing generic workspaces are interactive demonstrations backed by fictional in-memory data. Behaviour, Individual Needs, School Calendar and Facilities have dedicated preview workspaces. Student ID cards have a dedicated designer/print preview prototype. None of these previews should be connected to real student data until authentication, tenant resolution, capability checks, audit and persistence are implemented.

Recent UI improvements add labelled search/table controls, keyboard-operable record detail actions, a labelled create dialog and touch-friendly horizontal table scrolling. Mobile visual QA has **not** yet been verified. Next UI tasks:
1. Exercise every role and navigation item at 360px, 390px, 768px and desktop widths; fix any overflow, clipped actions, drawer or modal issues.
2. A dedicated teacher preview now covers class groups, sample rosters, assignment drafts/publishing, timetable and teaching resources. Continue by connecting these screens to authenticated teacher-scoped services, then extend teacher attendance and marks-entry previews with roster-aware offline drafts and server-side submission.
3. Student Information now has preview sections for profiles, guardian links with separate academic/finance preferences, enrolment history, proposed class allocation, document-status review and progression recommendations. Continue by replacing preview-only state with authenticated tenant-scoped services, private file storage, transactional dated enrolments, approval/audit/outbox events and E2E tests. Do not close the current placement until the new placement is approved; proposed placements are separate history entries.
4. Complete the ID-card designer, batch issue/reprint/revoke and real PDF/QR workflows only after their server-side security foundations exist.
5. Keep demo banners and fictional sample data explicit until each workflow is backed by verified server operations and tests.
