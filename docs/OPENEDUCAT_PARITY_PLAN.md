# OpenEduCat Capability Parity Plan for Rendo

**Status:** Baseline / implementation programme  
**Date:** 30 December 2026  
**Target branch:** `feat/openeducat-capability-parity`  
**Product:** Rendo — Mathyra Technologies Ltd  
**Purpose:** Rebuild the relevant OpenEduCat product capabilities natively in Rendo's approved TypeScript stack. This document is a scope and acceptance baseline; it does not claim the features are already implemented.

## 1. Direction

Rendo will aim for functional coverage of the publicly documented OpenEduCat capabilities, including equivalents for useful Enterprise capabilities, while remaining an independently designed and implemented product.

We will not copy OpenEduCat source files, UI, text, branding, screenshots, database schema, or proprietary implementation. We will study publicly documented workflows and recreate them using Rendo's own domain model, interaction design and code. Any future direct code/dependency reuse requires a separate provenance, compatibility, security and licence review.

**Important scope distinction:** OpenEduCat's public GitHub repository is its Community Edition codebase. The repository's current `20.0` branch contains 13 top-level `openeducat_*` add-ons. Its public product/documentation pages describe a much wider platform, including Enterprise-only capabilities. A rebuild of the public repository is therefore not the same as rebuilding every advertised product capability. Rendo's parity target is the documented capability set, not inaccessible proprietary source code.

OpenEduCat's own edition comparison currently distinguishes 28 functional areas: 6 fully included in Community, 7 basic in Community and 15 Enterprise-only. These labels describe OpenEduCat's editions; they do not constrain Rendo's own product packaging.

## 2. Rendo technology contract

- TypeScript strict mode; React 19; TanStack Start and Router; Vite.
- Tailwind CSS 4 and shadcn/ui; desktop-first administrative workspaces with mobile-first teacher/parent/student experiences.
- Modular monolith in a pnpm monorepo. No microservices by default.
- PostgreSQL as system of record, Drizzle ORM, versioned SQL migrations.
- Server-side authorization plus PostgreSQL row-level security for every tenant-owned data area.
- Tenant context derived from authenticated membership on the server, never trusted from browser input.
- Every important mutation validated, authorized, transaction-safe, idempotent where needed and audited.
- Domain events use a transactional outbox and idempotent consumers.
- AI extraction/generation creates drafts and suggestions only; a human approves consequential changes.
- Offline support is explicit and limited to approved workflows; queued changes are re-authorized and version-checked on sync.
- Low-bandwidth performance, responsive layouts, accessible keyboard flows and printable/exportable outputs are first-class requirements.

## 3. Capability catalogue and parity targets

The following is the complete product scope to evaluate and implement in coherent modules. Some capabilities are more relevant to universities than Ugandan nursery, primary and secondary schools. Rendo should support them through optional modules/configuration rather than force every school to use them.

### A. Core identity, institution and platform administration

- Multi-tenant school provisioning, school profile, campuses/branches and institution hierarchy.
- Academic years, terms/semesters, departments, education levels, classes, streams, courses/programmes, subjects and batches/cohorts.
- Student, guardian, faculty/staff and contact records with linked relationships.
- School-specific module entitlements, configuration, terminology, numbering, custom fields and document templates.
- User invitations, school memberships, role and permission administration, session/device management and MFA-ready design.
- Platform subscription lifecycle: reminders, grace period, read-only and suspension without deleting school data.
- Time-limited, school-approved, audited support access; no standing platform-operator access to learner records.
- Multi-currency and multi-campus capabilities where enabled.
- Setup wizard and guided readiness checks.

### B. Student information and lifecycle

- Student profiles, unique IDs, photographs, demographics, guardians/family, emergency contacts and previous-school details.
- Admission/enrolment history, class/stream history, progression, repetition, transfer, withdrawal, completion and alumni transition.
- Secure documents, verification, expiry, access control and retention.
- Academic history, attendance, published results, fee-account references and authorised activity timeline.
- Duplicate detection, review/merge, bulk import/export, advanced search, filters, student ID cards, letters and certificates.
- Parent/student self-service views and parent-linked learner access.
- Restricted health, welfare and safeguarding data with least-privilege access.

### C. Admissions and applicant CRM

- Enquiries/leads, applicant pipeline, application windows and configurable online forms.
- Applicant and guardian profiles, document upload, entrance/interview records and configurable application fee.
- Review stages, reviewer assignment, shortlist, rejection, waiting list, capacity, offers, expiry and acceptance.
- Offer letters and e-signature workflow where legally appropriate.
- Conversion to a student without duplicate identity creation; preserve application provenance.
- Re-enrolment, intake analytics, follow-up reminders, mass communications and applicant status portal.

### D. Academic structure, curriculum and teaching

- Academic programmes, levels, grades, classes, streams, subject catalogues, combinations, departments and teacher allocations.
- Uganda-first curriculum configuration for nursery, P1–P7, S1–S4 competency-based curriculum and S5–S6 combinations; no Uganda-specific assumptions in the core engine.
- Curriculum frameworks, learning areas, strands, topics, outcomes, competencies, schemes of work and syllabus coverage.
- Timetables, periods, room allocation, facilities, teacher workload, substitutions and clash detection.
- Lesson plans, reusable units, resources, attachments, delivery tracking and study-material allocation.
- Assignments/homework, deadlines, submissions, resubmissions, marking, rubric feedback and parent/student visibility.
- Academic year rollover with preview, validation, progression decisions and audit history.

### E. Attendance and leave

- Daily, class, lesson-period and staff attendance as separate record types.
- Present, absent, late, excused and school-configured states; reasons and evidence.
- Mobile-first roster marking, bulk actions, search, autosave/queued state and completion monitoring.
- Corrections through approval workflows with original value and audit history.
- Absence alerts, chronic absence patterns, parent notifications and cohort reports.
- Staff check-in/out, timesheets, leave requests, approvals and attendance summaries.
- Optional biometric, face-recognition, QR/RFID or kiosk integrations only after privacy, consent, security and legal assessment. Manual attendance must remain fully usable.

### F. Examinations, assessments and gradebook

- Exam sessions, categories, eligibility, schedules, room/hall allocation and hall tickets.
- Continuous assessment, coursework, tests, practicals, projects, competencies and rubrics.
- Configurable grading scales, grade boundaries, weights, rounding, comments and subject combinations.
- Keyboard-first marks grid, paste/import, draft recovery, explicit absent/exempt/missing/zero states and row-level validation.
- Moderation, HOD review, authorised approval, publication states and immutable published snapshots.
- Central gradebook, GPA/CGPA and credit/outcome-based grading where a school needs it.
- Transcripts, marksheets, report cards, analytics, rankings (school opt-in; visibility separately controlled) and historical comparisons.
- OMR scanning and auto-marking as an optional later capability, with human review and audit before results become official.
- AI-assisted marking, feedback, rubric generation and report comments as suggestions only.

### G. Learning management, quizzes and virtual classroom

- Course/content builder, learning units, resources, videos, documents and progress tracking.
- SCORM/H5P or equivalent content interoperability where feasible and licensed.
- Question bank, quiz authoring, timed tests, randomisation, auto-marking for objective questions and gradebook hand-off.
- Assignment annotations, multiple attempts, late-submission rules and rubric-based scoring.
- Forums, discussions, surveys, polls, gamification and course completion.
- Live class integrations through approved providers (Google Meet, Zoom, Teams or BigBlueButton); Rendo should not build video infrastructure from scratch.
- Online assessment integrity controls should be privacy-proportionate; no covert surveillance.

### H. Fees, finance and accounting

- Fee categories/structures, class- and student-specific charges, instalment plans, discounts, scholarships, bursaries, exemptions and refunds.
- Invoices, statements, receipts, arrears, collection plans, promises to pay and reminders.
- Cash/bank/mobile-money/provider payment records, hosted checkout and payment reconciliation.
- Provider-direct settlement to each school's account. Rendo never takes custody of school fees.
- Verified provider callbacks, unique references, idempotency and unmatched-payment queues.
- Double-entry ledger, chart of accounts, journals, cashbook, bank reconciliation, accounts receivable/payable, budgets, expenses, purchases and financial statements.
- Immutable posted records; corrections by reversal/amendment with reason and approver.
- Library fines, canteen, boarding, transport, payroll and inventory transactions integrate through one audited posting service.
- Multi-currency support where enabled.

### I. Library and digital resources

- Catalogue, authors, categories, copies, barcodes, members and circulation.
- Issue/return/renewal/reservation, due dates, fines, lost/damaged items and stock reconciliation.
- Digital resources/e-books and access entitlements where copyright permits.
- Library desk offline workflow with safe sync and audit.

### J. Facilities, campus and assets

- Rooms, classrooms, labs, halls, facilities, equipment and booking calendars.
- Asset register, assignment, condition, depreciation where relevant, maintenance and disposal.
- Staff/student asset requests, approvals and return/clearance workflows.
- Maintenance requests, work orders, vendors and cost tracking.
- Multi-campus support as an optional entitlement; school-level deployments remain simple.

### K. Hostel / boarding

- Hostels, dormitories, rooms, beds, occupancy, allocation and room changes.
- Check-in/out, leave requests, gate passes, visitor records and authorised pickup.
- Boarding attendance, incidents, welfare escalation and parent visibility under permissions.
- Hostel charges and deposits integrate with Finance.

### L. Transport

- Vehicles, drivers, attendants, routes, stops, schedules and capacity.
- Student route/stop assignment, transport eligibility and route changes.
- Vehicle inspections, maintenance, fuel/operating costs and document expiry.
- Transport charges and authorised route/arrival communications.
- Optional GPS integration only through a vetted provider and explicit school policy.

### M. Student welfare, health, discipline and grievance

- Restricted health records, sickbay visits, medication notes and emergency actions.
- Behaviour/discipline incidents, interventions, referrals, follow-up and parent communication.
- Leave, mentoring, student support, achievements, skills and progression notes.
- Grievance/complaint intake, assignment, confidentiality, resolution and escalation.
- Strict separation of safeguarding and health data from ordinary teacher, parent and analytics views.

### N. Faculty, HR and payroll

- Staff profiles, departments, roles, qualifications, contracts, documents and employment history.
- Recruitment pipeline, onboarding, leave, attendance, timesheets, appraisals and performance reviews.
- Payroll runs, salary components, allowances, deductions, statutory configuration, payslips and approvals.
- Payroll postings to the common ledger with immutable run history.
- School-configured local payroll rules; Uganda tax/statutory calculations require current expert validation before production.

### O. Communication, portal and engagement

- Role-scoped student, parent, teacher and staff portals.
- Announcements, notice board, targeted/mass email, SMS, WhatsApp provider integration and in-app notifications.
- Consent, contact preferences, message templates, delivery state, retries and spend controls.
- Events, appointments, meetings, surveys, polls, discussion forums, grievance/helpdesk tickets and news/blog portal.
- One notification queue with school credit/limits and consent checks.

### P. CRM, events, placement, alumni and research

- Enquiry CRM, lead ownership, follow-ups, admission conversion and activity history.
- Events, calendars, registration, attendance and logistics.
- Alumni profiles, graduate cohorts, reunions, jobs and alumni communications.
- Career/placement drives, employer relationships, job postings, skills and applications.
- Thesis/research registration, supervisor assignment, milestones, submission and evaluation for tertiary institutions.
- Convocation/graduation candidate lists, ceremonies, schedules and logistics.

### Q. Analytics, reporting and documents

- Role-specific KPI dashboards with drill-down and date/term context.
- Academic, attendance, admission, finance, staff, library, transport, boarding and operational reports.
- Saved report filters, scheduled reports, PDF/CSV/XLSX exports and print layouts.
- Document management, templates, versioning, access rules, verification and retention.
- E-signature and document verification features only with a legally valid provider/workflow.
- Audit trail, data-quality queues and export access logs.
- Aggregated reporting minimum-group thresholds; never expose student-level data in platform-wide group analytics.

### R. Workflow, integration and platform services

- Configurable approval chains for admissions, marks, fee adjustments, refunds, purchases, leave, payroll, asset requests and data corrections.
- REST API, webhooks, OAuth-style integrations, API keys/service accounts and per-school rate limits.
- Integration adapters for payments, SMS/email, video classrooms, identity providers, government reporting and import/export.
- Import mapping, preview, validation, duplicate checks, error reports, rollback and import provenance.
- Backups, restore verification, health monitoring, audit search, retention controls and incident response.
- Feature/module entitlements enforced server-side and in the database, not only hidden navigation.
- Multi-language, multi-currency, configurable calendars and country-specific packs.

## 4. Uganda-first product decisions

The full catalogue is not a mandate to ship every university feature in the first release. Rendo's release order remains governed by `docs/ROADMAP.md` and the founder's approved rules.

**First operational release:** tenant/security foundations; school setup; student records; staff; classes/subjects; admissions; daily and lesson attendance; assessment/marks and report cards; fee invoices, receipts, balances and reconciliation.

**Next school operations:** timetable, parent/student portals, communication, library, HR/leave, inventory/procurement, transport and boarding.

**Advanced/optional:** LMS, quiz engine, AI teaching assistance, OMR, biometrics, live classroom, advanced analytics, alumni, placement, thesis/research, multi-campus and e-signatures.

Uganda-specific integrations (UNEB, EMIS/Ministry, MTN MoMo, Airtel Money, SchoolPay, SMS/WhatsApp providers) must not be represented as live until official specifications, credentials, approvals, provider verification and sandbox tests are obtained.

## 5. Architecture boundaries

| Domain | Owns the source of truth for | Key hand-offs |
|---|---|---|
| Identity & tenancy | schools, users, memberships, roles, entitlements | tenant context and permission checks |
| Student Information | learner identity, guardians, enrolment, lifecycle | admissions, attendance, exams, finance, portals |
| Admissions | applications, stages, offers | accepted offer creates/enables SIS enrolment |
| Academics | curriculum, classes, subjects, timetable, lessons | attendance rosters, exam schedules, LMS |
| Attendance | attendance events and corrections | notifications, welfare, reporting |
| Examinations | marks, grading, moderation, publication | report cards, portals, analytics |
| Finance | invoices, payments, ledger, reconciliation | provider adapters, receipts, dashboards |
| HR | staff employment, leave, payroll runs | permissions, finance ledger |
| Library / Operations | loans, stock, facilities, transport, boarding | fees/ledger, student/staff records |
| Communications | consent, messages, delivery | all modules through a queued interface |
| Reporting | derived views and authorised aggregates | read-only consumption of domain data |

Cross-module updates use versioned domain events written to an outbox in the same database transaction. Consumers are idempotent. Domain ownership follows approved rule R5; modules reference IDs rather than maintain competing copies of the same fact.

## 6. Delivery sequence and acceptance gates

Each stage must deliver a complete vertical slice, not a navigation link or static mock-up.

1. **Baseline and design system:** inventory current screens, establish shared tables/forms/detail views, responsive patterns, loading/empty/error states and navigation contracts.
2. **Core platform:** PostgreSQL/Drizzle migrations, authentication, school membership, tenant context, permissions, RLS, module entitlements, audit log, outbox and synthetic fixtures. Prove School A cannot read or mutate School B.
3. **School foundation:** onboarding, school settings, academic calendar, classes, subjects, staff and student lifecycle.
4. **Admissions + attendance:** complete application-to-enrolment and daily/lesson attendance workflows, including approved offline queue and sync tests.
5. **Assessment + reports:** assessment setup, marks grid, moderation/approval/publication, report cards, exports and historical results.
6. **Finance:** invoices, receipts, provider verification, reconciliation and immutable double-entry ledger; prove funds settle directly to the school.
7. **School operations:** library, HR, payroll, inventory, facilities, transport, boarding and communications.
8. **Advanced learning and enterprise-equivalent capabilities:** LMS, quizzes, virtual classroom integrations, AI assistance, OMR, advanced dashboards, alumni, placement, research, workflow builder and multi-campus.
9. **Production readiness:** load/security tests, backup restore, monitoring, legal/privacy review, deployment and pilot acceptance.

A feature is **done** only when it has: complete role-aware UI; validated server action; tenant and permission enforcement; database migration where required; audit event; normal/invalid/unauthorised tests; loading/empty/error states; synthetic seed data; and documentation. A visual preview alone is not complete.

## 7. Licensing and provenance

The OpenEduCat GitHub README identifies the Community Edition as LGPL-3.0. The exact upstream `LICENSE`, per-module notices and bundled third-party asset/dependency licences must be reviewed before any source reuse. The website's Enterprise feature pages are product descriptions, not a grant of access to Enterprise source code. Rendo's default approach is clean-room reimplementation from publicly described behaviour and independently authored code. Obtain legal review before distributing any derivative work or incorporating upstream code.

## 8. Reference sources reviewed

- OpenEduCat Community repository: https://github.com/openeducat/openeducat_erp (current default branch: `20.0`).
- OpenEduCat public feature catalogue: https://newdocs.openeducat.org/features/
- OpenEduCat module documentation index: https://newdocs.openeducat.org/settings/modules/
- OpenEduCat Community vs Enterprise comparison: https://www.openeducat.org/compare-editions/
- OpenEduCat platform capabilities: https://openeducat.org/features/platform/

Vendor-published module counts and edition descriptions can change and are not independently audited. Re-check these references during implementation planning.
