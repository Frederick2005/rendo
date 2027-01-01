# Rendo implementation status

Last updated: 1 January 2027

This is an evidence-based status ledger. A screen or specification is not proof that a production workflow is complete.

## Current Phase 1a addendum (supersedes older historical rows where they conflict)

- Original migrations 0001–0005 remain unchanged; Supabase CLI copies plus forward migrations 0006–0013 establish the Auth/RLS/server security boundary.
- Email/phone password sign-in, signup/verification, password recovery, encrypted HttpOnly sessions, TOTP enrollment/challenge/verification and server command endpoints have been authored.
- A guarded synthetic seed creates five fictional schools with 500, 750, 1,000, 1,250 and 1,500 learners (5,000 total).
- Hosted Phase 1a security SQL tests passed after the final privilege changes; Supabase security advisor returned zero lints.
- Local Supabase reset/CI and application build/type/lint/unit/smoke checks are still pending. Real SMTP/SMS and TOTP browser journeys are not yet verified.
- The restricted server-login password and session-cookie secret have not been provisioned. No application-to-database connection has been attempted.
- Temporary hosted project use is explicitly authorised only for synthetic-data integration tests; see `docs/PHASE_1A_HOSTED_TEST_AUTHORIZATION.md`.
- Phase 1b module switches, subscriptions, support-access grants and full-export request/approval workflows remain deferred.
- The five-school seed was moved from Phase 2 into Phase 1a by explicit founder request; persistent student CRUD and ID-card workflows remain Phase 2.

| Domain | Implemented in this branch | Still required before production |
|---|---|---|
| Tenant foundation | PostgreSQL tenant tables, membership/role/capability catalog, RLS policies and audit/outbox/idempotency foundations in migration 0001 | Production auth provider, trusted session-to-school resolver, runtime DB role configuration, verified integration tests and operational backup/restore |
| Student identity | Student lifecycle validation, generated school/year student numbers, atomic PostgreSQL counters, guardian and status-history tables in migration 0002; interactive preview for directory, profiles, guardian links/preferences, enrolment history, class allocation, document review and progression | Authenticated server services, persistent registration/search/detail and guardian CRUD, private document upload/verification, transactional enrolment and progression approvals, import, audit/outbox integration and E2E/concurrency tests |
| Student ID cards | Template model and validation, school-scoped template/issue/event tables, version/issue immutability, one active card per learner, QR token-hash storage, card designer preview, local logo/photo preview, front/back print sheets | Persisted template editor, drag/resize layout designer, private object storage, live student data, server-side batch issuance, cryptographic QR token service and rate-limited verification endpoint, true PDF output, crop marks, duplex alignment, reprint/revoke workflows and browser/PDF integration tests |
| Academic structure | Academic year/term/class level/class/stream/subject/class-subject/enrolment schema, tenant RLS, date/capacity/state validation, status and class-transfer history, TypeScript validation and unit tests | Authenticated services, academic setup UI, class/stream allocation UI, year progression workflow, transfer approvals, timetable integration and E2E/concurrency tests |
| Timetable | Pure weekday/time-slot validation, teacher/class/room/cohort overlap detection, publication precondition and time formatting; unit tests | Persisted versioned schedules, trusted school-owned references, periods/calendars/rotation days, availability and room constraints, atomic publication, cover/substitution, permissions, audit, UI and cross-tenant/concurrency/E2E tests |
| Admissions | Pure applicant validation, review/offer/acceptance transition rules and offer-expiry checks; unit tests | Application persistence, configurable application forms, document verification, transactional conversion to student/enrolment, notifications and audit |
| Attendance | Pure daily/lesson register validation, mark summaries, state transitions and correction validation; unit tests | Persisted registers, trusted class rosters, offline queue, approval/correction history, absence follow-up, reporting and E2E tests |
| Assessments | Pure marks validation, summaries and moderation/publication state transitions; unit tests | Assessment configuration persistence, teacher assignment, grade scales, moderation UI, publication, report cards, imports/exports and audit |
| Finance | Pure invoice validation/arithmetic, payment allocation guards and invoice-state derivation; unit tests | Persistent fee structures/invoices/ledger, provider callbacks and signature verification, reconciliation, receipts, reversals, expenses, permissions and accounting reports |
| Staff | Pure leave request/balance/approval rules; unit tests | Staff records, calendar-aware leave calculation, persisted balances, approvals, timetable coverage, payroll controls and UI |
| Library | Pure checkout/renewal/return rules and circulation policy validation; unit tests | Catalogue/copy/loan persistence, holds, barcode workflows, notices, fines policy, inventory and UI |
| Inventory | Pure stock movement validation and deterministic balance calculation, scoped single school/item/store ledger, idempotency/non-negative-stock guards, purchase order lifecycle, partial goods receipt and over-receipt prevention; unit tests | Persistent catalogue/stores and PO/receipt records, atomic paired transfers and stock posting, concurrency-safe receiving, supplier reconciliation, permissions, audit, stocktake, UI and cross-tenant/E2E tests |
| Communications | Pure message validation, school-scoped recipient eligibility, opt-in/verification checks, quiet-hours calculations, message lifecycle and delivery summaries; unit tests | Persisted consent/preferences, trusted audience resolution, provider adapters, transactional outbox, retries, delivery receipts, UI and cross-tenant/E2E tests |
| Learning | Pure assignment validation, lifecycle, sequential submission attempts, late-work policy and grading feedback/score rules; unit tests | Persistent resources/submissions, private uploads, roster authorization, offline retries, learner/teacher UI, immutable versions and E2E tests |
| Behaviour | Pure restricted case validation, lifecycle, assignment/closure rules and access-level comparison; unit tests | Separate sensitive storage/policies, server-side capability checks, audit, escalation workflow, secure notifications and cross-tenant tests |
| Transport | Pure route/stop validation, vehicle capacity and learner allocation checks; unit tests | Vehicle/driver records, cross-route duplicate allocation enforcement, trip registers, incidents, guardian permissions, live-location policy and UI |
| Boarding | Pure room/bed capacity, uniqueness, date-range and overlapping learner allocation validation; unit tests | Persisted houses/rooms/beds, concurrent booking controls, roll calls, leave passes, safeguarding permissions, maintenance and UI |
| Individual needs | Pure restricted support-plan validation, date rules, lifecycle and access-tier comparison; unit tests | Persistent restricted records, server-side authorization, audit history, consent, review reminders, private files and E2E tests |
| Facilities | Pure facility and booking validation, approved-booking conflict checks and lifecycle rules; unit tests | Persistent facility inventory, maintenance/recurring bookings, concurrency-safe approvals, permissions, audit and UI |
| Platform subscriptions | Pure subscription lifecycle window and module entitlement evaluation for trial, active, past-due grace, suspended and cancelled states; unit tests | Persistent plans/subscriptions, provider billing, server-side module gating, data export on cancellation, support access and audit |
| Student/guardian portals | Pure resource visibility and school/learner/verified-guardian access policy; denies ordinary portal access to behaviour, support and medical records; unit tests | Authentication/session integration, persisted guardian verification lifecycle, server enforcement on every query/file/export, portal UI and cross-tenant tests |\n| School calendar | Pure event validation, all-day/timed date rules, lifecycle and published holiday/closure lookup; unit tests | Persistent calendars, recurrence, timezone validation, timetable/attendance integration, audience authorization and UI |
| Reports | Frontend previews and research/specification work to varying degrees | Permission-aware report definitions, tenant-scoped queries, export jobs, reconciliation, retention and automated tests |
| Competitor audit | Pinned Gibbon and Frappe Education repositories, repository inventories, selected workflow/source/test review and feature coverage mapping | Remaining modules, edge cases, extension ecosystems, deeper tests and final traceability review; audit is not exhaustive |

## Claude Code continuation

Use `docs/claude/REMAINING_FEATURES_HANDOFF.md` as the ordered implementation backlog. It identifies dependencies, security requirements, acceptance criteria and the boundary between existing foundations and unfinished production workflows.

## Current implementation rules

- Current Phase 1a work is on `phase-1a/supabase-auth-security`; open a PR for Claude audit and founder review, and never merge it.
- Apply migrations to fresh local Supabase in CI and to the single founder-authorised temporary hosted test project only; never apply them to production.
- Do not label previews as persisted production functionality.
- Never generate a replacement student number when reprinting an identity card.
- Do not encode student personal data in QR payloads.
- Before production, verify Auth provider configuration, provision the restricted runtime credential in server secrets, test the web database connection and exercise all privileged flows end-to-end.
- For every domain, track migration, domain rules, server operations, UI, permissions, audit, tests and operational requirements separately.


## Frontend preview coverage (30 December 2026)

The owner workspace now exposes dedicated interactive preview screens for Behaviour, Individual Needs, School Calendar and Facilities in addition to the existing module workspaces. These screens include section tabs, searchable record lists, record detail panels, create forms, sample status indicators and temporary in-session state. The owner navigation links to each screen.

Mobile treatment for these new screens:
- Responsive statistic cards collapse from four columns to two and then one where appropriate.
- Tables stay inside horizontal scroll containers rather than forcing the whole page wider than the device.
- Tabs scroll horizontally; search controls and primary actions become full width on narrow screens.
- Create forms use a single column and fit within the available viewport height.
- Existing app-shell navigation already has a mobile drawer and scrim.

Important boundary: these are **interactive frontend previews**, not live school workflows. Sample data is fictional; created items remain in React state and are lost on reload. No authentication, persistence, tenant authorization or live server operations are implied. Existing generic module previews should be treated the same way unless a specific vertical slice is explicitly marked as database-backed and verified.

- The owner navigation also exposes Approvals and Learning, so these existing workspace areas are reachable without switching to the headteacher or teacher demo role.
- Teachers now have a dedicated responsive preview workspace for class groups and sample rosters, assignment drafts/publishing, weekly timetable and teaching resources. Attendance and marks entry continue to use their existing specialised preview workflows. All teacher data and actions remain fictional and in-memory.
- Student Information now has dedicated preview sections for profiles, guardian relationships and independent academic/finance communication preferences, dated enrolment history, proposed class allocation, document review and year progression. The registration form uses date, sex, class/stream and telephone controls, with optional other names, date of birth and admission number. Proposed placements are appended without closing the current placement until approval. The profile also previews lifecycle status transitions using the shared transition rules, requires a reason, and requires a leaving date for withdrawal/graduation. The registrar's Class allocation navigation item now opens this student enrolment workflow. The ID-card front preview now reflects the configured school logo/name and selected learner's academic year.
- The shared module tables now use explicit labelled table/search controls, keyboard-operable detail buttons, and a labelled modal dialog. The mobile table container has touch-friendly horizontal scrolling and action targets.
- The new owner links route Learning to the learning domain and Approvals to the approval centre.
- Responsive CSS has been improved, but visual QA at narrow phone, tablet and desktop viewport sizes is still pending. Do not mark mobile testing as passed until it has been exercised in a browser.
