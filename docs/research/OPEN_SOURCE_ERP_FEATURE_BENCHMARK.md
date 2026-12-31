> **Research evidence only.** This file records observed upstream product behaviour and source paths; it is not Rendo architecture or implementation authority. Follow `CLAUDE.md`, `AGENTS.md`, `docs/ARCHITECTURE.md`, `docs/ROADMAP.md` and the current decisions in `docs/DECISIONS.md` for Rendo's stack, security model and phase scope. Older references to Drizzle, legacy branches or previous phase plans are historical and superseded. Do not copy upstream code, schemas, text, assets or distinctive UI; obtain a separate licence review before any reuse.

# Open-source school ERP feature benchmark and Rendo adoption plan

Last reviewed: 29 December 2026

## Source repositories reviewed

This is a feature-level product benchmark. Rendo is not importing or copying source code from these projects. We are studying documented workflows and implementing original TypeScript/React experiences that fit Rendo's architecture, Uganda-first requirements, tenant boundaries and role model.

| Project | Repository | Useful product patterns | License noted in repository |
| --- | --- | --- | --- |
| Gibbon | https://github.com/GibbonEdu/core | Teacher planner, lesson resources, markbook, rubrics, formal assessment, cohort tracking, student profiles, attendance, activities, library, messaging, finance, configurable role access | GPL-3.0 |
| Frappe Education | https://github.com/frappe/education | Student and teacher records, admissions, fee structures, course scheduling, assessment plans, bulk assessment-result entry, student self-service portal | AGPL-3.0 |
| RosarioSIS | https://github.com/francoisjacquet/rosariosis | Gradebook with weighted assignments and grading periods, progress reports, report cards/transcripts, attendance, eligibility, scheduling, student billing, custom reports | GPL-2.0 |
| OpenEduCat Community | https://github.com/openeducat/openeducat_erp | Admissions, SIS, courses/batches, examinations, finance, attendance, timetable, library, transport, hostel, communications, analytics, HR/payroll, modular activation | LGPL-3.0 |

Licences above are the licence declared by the reviewed repository at the time of review. Re-check the exact upstream version, dependencies, assets and licence obligations before copying or adapting any code. This plan adopts product ideas and workflow patterns, not third-party source code, branding, screenshots or assets.

## Feature adoption matrix

Legend: **Existing preview** = a Rendo demo interface exists; **Enhance** = deepen the current interface/workflow; **Add** = a new feature area or capability; **Later** = deliberately deferred until core workflows and backend exist.

| Area | Benchmark features worth adopting | Rendo direction | Priority |
| --- | --- | --- | --- |
| Student information | Unified learner profile, longitudinal academic/attendance/behaviour history, fast search, guardian links, documents and alerts | One learner record with permission-filtered panels and history timeline | P1 |
| Admissions | Application forms, document checklist, review queue, waitlist, offers, expiry, re-enrolment | Configurable stages, capacity-aware waitlist, seven-day default offer expiry, human approval | P1 |
| Academic structure | Academic years, terms, classes, streams, subjects, teacher allocation, curriculum | Configurable Uganda nursery, P1-P7, S1-S4 CBC and S5-S6 combinations; school-specific grading | P1 |
| Marks and gradebook | Spreadsheet-style class entry, assessment plans, weighted assignments, marking periods, progress reports | Fast keyboard-first grid; draft, submit, moderation, approval and publication states | P1 |
| Assessment quality | Rubrics, competency/outcome tracking, formal internal/external assessment, score conversion | Competency rubric builder and configurable assessment categories/scales | P2 |
| Academic analytics | Individual/cohort trends, subject comparison, class distributions, progress over time | Teacher class insights; leadership-only aggregate analysis; no default public ranking | P2 |
| Attendance | Daily and lesson registers, history, exception correction, attendance patterns | Keep separate daily and lesson attendance; offline queue and correction approvals | P1 |
| Timetable and planner | Teacher/student timetable, lesson plans, calendar, room booking, homework and resources | Add planner, schemes of work, lesson notes and conflict-aware timetable | P2 |
| Finance | Fee structures, invoices, payment schedules, receipts, balances, reconciliation, expenses | Immutable ledger; provider-direct settlement; payment plans and auditable reconciliation | P1 |
| HR/payroll | Staff directory, contracts, leave, payroll, appraisals and workload | Effective-dated statutory settings; approvals and restricted HR records | P2 |
| Library | Cataloguing, copies, loans, returns, overdue items and fines | Add library circulation and stock history | P2 |
| Transport/boarding | Routes, vehicles, student allocations, dormitories, rooms, occupancy and movements | School-selectable modules with independent activation | P2 |
| Communication | Audience-based announcements, SMS/email, delivery status, templates and queues | Consent-aware notification outbox, SMS wallet and per-school spending limits | P2 |
| Parent/student portals | Results, report cards, attendance, balances, timetable, assignments and documents | Publish only approved records; linked-parent access and age-appropriate student access | P2 |
| Discipline/welfare | Behaviour observations, incidents, follow-up, restricted student alerts | Add with strict permissions; health/safeguarding excluded from AI by default | P2 |
| Operations | Visitor log, gate pass, sickbay, assets, procurement and maintenance | Modular operations suite after student/academic/finance foundations | P3 |
| Integrations | Import/export, external assessment exchange, messaging and payment adapters | Validated CSV/XLSX imports, clear row errors, approved UNEB/EMIS exchange only | P1/P2 |
| Reports/documents | PDF reports, transcripts, report cards, custom reports and document history | Template-driven PDFs, versioning and QR verification for official documents | P1/P2 |

## Assessment & marks-entry design

### Roles

- **Teacher:** creates/opens assigned assessments, enters marks, imports a supported file, resolves validation errors and submits the class result.
- **Head of Department (where configured):** moderates subject marks, checks outliers and returns work with a reason.
- **Headteacher:** sees completion, class/subject performance, exceptions and submitted/approved results; can approve publication when the school's workflow requires it. The headteacher does **not** get a marks-entry editor by default.
- **Registrar:** maintains approved academic records and authorised result corrections; cannot silently change a submitted mark.
- **Owner:** sees school-level progress and audit summaries; detailed access remains permission-controlled.
- **Parent/student:** sees results only after publication and only for linked/own learner records.

### Entry workflow

1. Assessment setup defines academic year, term, class, subject, category, date, maximum mark, weighting and deadline.
2. Rendo loads the authoritative class list and student identifiers.
3. Teacher enters marks in a spreadsheet-style grid with keyboard navigation and clear save state.
4. Each row supports a numeric mark or an explicit state: Absent, Exempt or Missing. Missing is never silently converted to zero.
5. Validation flags out-of-range values, duplicate rows, missing marks, invalid student identifiers and unusual changes.
6. Teacher submits; the submitted version is locked against ordinary edits.
7. Optional HOD moderation checks class totals, grade distribution and exceptions, with return-for-correction and reason.
8. Headteacher/authorised approver approves publication according to the school's configured workflow.
9. Approved results feed report cards, transcripts, portals and analytics. Every change is auditable.

### Capture methods

- Manual grid entry is the baseline.
- CSV/XLSX import should map columns, preview rows, validate student IDs and show row-level errors before applying anything.
- Photo/OCR extraction is a later AI-assisted capture path. It must show confidence and uncertain student matches; a teacher verifies every extracted value before import. AI never publishes marks or edits the official register autonomously.

### Safeguards

- A missing mark, absent learner, exempt learner and zero mark are different states.
- Marks above the configured maximum are rejected, not silently capped.
- Reopening a submitted assessment requires permission, a reason and an audit event.
- Class rankings are off by default; school opt-in and separate parent/student visibility switches are required.
- A headteacher's dashboard may show subject/class aggregates and submission status without granting mark editing.
- Offline marks capture follows Rendo rules R15-R16: queued actions include actor, device, timestamp and version; conflicts are shown for human resolution; offline mode expires 30 days after last successful sync.

## Delivery order

1. **First UI milestone:** role-specific assessment views and a keyboard-first marks-entry grid with explicit mark states, validation, import/export affordances and review workflow. All data remains synthetic/demo-only.
2. **Core backend milestone:** assessment entities, permission keys, tenant-safe services, immutable submission versions, moderation decisions and audit events.
3. **Academic quality milestone:** grading scales, weighted gradebook, rubrics, competency assessment, report-card templates and cohort analytics.
4. **Integration milestone:** safe CSV/XLSX imports, then AI-assisted photo extraction after privacy review and human verification controls.
5. **Expansion milestone:** planner/LMS, library, transport, boarding, welfare and wider operational modules based on pilot demand.

## Important product boundary

The four upstream systems are separate products with different stacks and licensing obligations. Rendo remains a TypeScript/TanStack modular monolith. Rebuild the useful workflows natively; do not transplant PHP, Python/Frappe or Odoo modules into Rendo. Do not claim any preview feature is operational until persistence, authentication, authorization, audit logging and automated tests exist.
