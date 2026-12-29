# Rendo open-source feature coverage and implementation contract

**Purpose:** use mature school-management products as product research, then rebuild the relevant workflows natively in Rendo. This is a requirements and acceptance baseline, not a claim that every listed capability is already implemented.

**Reviewed references**
- Gibbon: https://gibbonedu.org/features/ and https://docs.gibbonedu.org/guides/modules/planner/lesson-planner
- RosarioSIS: https://www.rosariosis.org/discover/ and https://www.rosariosis.org/documentation/
- Frappe Education: https://docs.frappe.io/education/introduction and https://github.com/frappe/education
- OpenEduCat Community: https://github.com/openeducat/openeducat_erp

Rendo adopts useful product patterns and capability coverage, not upstream source code, logos, screenshots, text, or database structures. The projects use different technology stacks. Any future third-party code or dependency must receive a separate compatibility, security, provenance, and licence review before inclusion. The upstream repositories identify different licences (Gibbon GPL-3.0, RosarioSIS GPL-2.0, Frappe Education AGPL-3.0, OpenEduCat Community LGPL-3.0); re-check the exact version and all dependency/asset licences before any code reuse.

## 1. Product principles

1. **Complete school operations, not a collection of unrelated CRUD pages.** Each module owns its records and hands off events to other modules through explicit contracts.
2. **Configurable by school and country.** Academic years, term structures, grading, curricula, fee schedules, calendars, document templates, currencies, and optional modules are configuration—not hard-coded assumptions.
3. **Role-first workflows.** A teacher should land on classes and lessons; a bursar on collections and reconciliation; a registrar on admissions and records; a headteacher on exceptions, approvals and performance; parents and students on their own permitted information.
4. **Safe by default.** Tenant isolation, server-side permissions, audit trails, approvals, data minimisation, and explicit publication states apply to every sensitive workflow.
5. **Low-bandwidth and mobile-aware.** Fast pages, compact data transfer, progressive enhancement, installable PWA, and controlled offline workflows matter for schools with limited connectivity or devices.
6. **Human accountability.** AI may extract and suggest. It must not autonomously publish marks, change official learner records, approve money, or send consequential communications.
7. **No custody of school funds.** Payment providers settle directly to the school's account. Rendo verifies, allocates, reconciles and audits.

## 2. Complete module capability catalogue

The items below are the intended product scope. A module is not complete merely because a navigation item or static preview exists. Its workflows, permissions, validation, audit, loading/empty/error states, tests, exports and inter-module hand-offs must also work.

### A. Platform and school administration
- Platform tenant provisioning, school onboarding, subscription plans, billing status, usage limits and module entitlements.
- School profile, campuses/branches, contacts, branding, school type, levels, ownership and operating policies.
- Guided onboarding with resumable steps: profile, academic calendar, classes/streams, subjects, staff, roles, student import, fee setup, document templates and readiness review.
- Academic years, terms/semesters, school days, holidays, events, calendar and configurable school periods.
- School-specific modules on/off, configuration, custom fields, numbering sequences, grading scales and document templates.
- User invitations, memberships, role assignment, permission matrix, MFA-ready account security, session/device management.
- Subscription reminders, grace period, read-only and suspension states; suspension must never delete school data.
- Time-limited, school-approved and audited support access. No standing platform-staff access to school records.
- Owner-requested full data export with platform-owner release and audit, according to approved product rule R3.

### B. Student information system (SIS)
- Unique learner identity, profile/photo, demographics, contacts, guardian/family relationships and emergency contacts.
- Admission/enrolment history, previous school, class/stream history, status, promotion, repetition, transfer, withdrawal and completion.
- Documents and attachments with type, expiry, verification, access rules and retention.
- Restricted medical, welfare and safeguarding notes; never expose these to general staff roles or AI by default.
- Academic history, published results, attendance, behaviour/discipline, fee account summary and authorised document history.
- Advanced search and filters, duplicate detection, merge review, custom fields, bulk import/export and data-quality queues.
- Student ID cards, letters, certificates, transfer forms and profile printouts.
- Parent/guardian self-service requests for personal-data changes; school review, approve/reject and audit.
- Longitudinal learner timeline with source module, actor, timestamp and change history.

### C. Admissions and enrolment
- Public or school-branded application forms with configurable fields, validation and application windows.
- Applicant profiles, guardian details, document uploads, entrance/interview records and application fees where configured.
- Configurable stages, reviewer assignment, internal notes, shortlist, selection, rejection, waitlist and capacity controls.
- Offer generation, expiry, acceptance/decline, follow-up and conversion to a learner record.
- Prevent duplicate learner creation; preserve application-to-enrolment provenance.
- Re-enrolment/returning learner confirmation, admission analytics and intake forecasts.
- Parent-facing application status and secure document submission.

### D. Academic structure, curriculum and teaching
- Configurable education levels, grades, classes, streams, subjects, subject combinations, class teachers and teacher allocations.
- Uganda-ready configuration for nursery, P1–P7, S1–S4 competency-based learning and S5–S6 subject combinations, without hardcoding the platform to Uganda.
- Curriculum frameworks, learning areas, strands/topics, learning outcomes, competencies, schemes of work and syllabus coverage.
- Teacher timetable, room/facility booking, substitution, conflict detection, calendar and student timetable.
- Lesson planner by class/date/subject, reusable units, rich resources, attachments, lesson notes and delivery status.
- Homework/assignments: publish, due dates, submission, attachments, marking, feedback, resubmission and parent/student visibility.
- Class resources catalogue, reusable teaching materials and subject/course resource libraries.
- Academic year rollover with preview, validation, promotion decisions, exceptions and reversible audit history.

### E. Attendance
- Daily school register, class/form register, lesson-period attendance and staff attendance as distinct record types.
- Present, absent, late, excused and other school-configured codes; reason and supporting note where appropriate.
- Fast mobile-first teacher register with roster search, bulk marking, save state and clear submission status.
- Attendance correction requests, approval, reason, original value and audit event.
- Late arrival/early departure, gate entry/exit, authorised pickup and visitor-linked workflows if enabled.
- Parent notifications, absence follow-up, patterns, chronic absence alerts and cohort reports.
- Teacher completion monitoring, attendance summaries and date-range exports.
- Offline capture only for approved actions; queued changes retain actor, device, timestamp and version, then undergo server permission/version checks on sync.

### F. Assessment, examinations and results
- Assessment plans, categories, exam sessions, assessment timetable, subject/class allocations and learner eligibility.
- Continuous assessment, tests, coursework, practicals, projects, competency rubrics and formal internal/external assessment records.
- Configurable grading scales, grade boundaries, weights, aggregates, rounding rules, comments and subject combinations.
- Keyboard-first spreadsheet marks entry with authoritative roster, paste support, explicit zero/Absent/Exempt/Missing states, autosave indication and draft recovery.
- CSV/XLSX import with column mapping, preview, row-level validation, duplicate detection and all-or-nothing/partial-import policy made explicit.
- AI/photo/OCR extraction as a later capture path: confidence per cell, uncertain student match review, teacher confirmation and draft-only import.
- Outlier checks, missing-mark detection, class totals, moderation, return-for-correction and reasoned approval.
- Versioned submission snapshots; submitted marks cannot be silently overwritten. Reopen requires permission, reason and audit.
- Publication approval and scheduled release. Parent/student portals only see published results.
- Report-card templates, term reports, transcripts, result slips, PDF print/export and document verification.
- Student/class/subject/cohort trends, grade distributions, competency progress and historical comparisons.
- Class ranking is disabled by default and must be an explicit school configuration with separate visibility rules.
- Teacher enters marks; HOD may moderate; headteacher oversees and approves publication; registrar maintains authorised records; owner sees school-level oversight. UI visibility is not a security boundary.

### G. Finance, fees and accounting
- Fee categories/items, class-specific fee structures, optional charges, discounts, scholarships, bursaries, waivers and approval limits.
- Student charges, invoices, instalment/payment plans, due dates, statements, balances and reminders.
- Payment channels: cash/bank/mobile money/provider integrations, with payment intents and provider references.
- Provider callback signature verification and server-side transaction verification; pending provider claims are not paid.
- Allocation to invoices, partial/overpayments, unallocated funds queue, duplicate detection, refunds/reversals and receipts.
- Reconciliation against provider/bank statements, settlement status, unmatched transactions and named queue ownership.
- Immutable double-entry ledger; corrections by reversal/amendment, never silent edit. Every posting traces to a source document.
- Expenses, purchase requests, approval chains, supplier records, payment evidence and reimbursements.
- Cashbook, income/expense summaries, receivables/payables, ageing, daily transactions and financial reports.
- School-owned funds settle directly to the school. Rendo does not hold or route school fees through a Mathyra-controlled wallet.

### H. Staff, HR and payroll
- Staff profiles, contacts, qualifications, documents, contracts, departments, roles and school assignments.
- Recruitment/onboarding, leave requests, attendance, substitutions, workload, appraisal and disciplinary workflow.
- Payroll periods, salary structures, allowances, deductions, advances, statutory settings, payslips and payroll approval.
- Payroll journal hand-off to Finance; payment file/export only after authorised sign-off.
- Restricted HR access, effective dates, history and audit.

### I. Communication and portals
- Parent, student, teacher and staff portals with relationship-scoped access.
- Announcements, notices, newsletters, targeted audiences by class/stream/role and scheduled publishing.
- Email, SMS, in-app and optional messaging-provider integrations via a consent-aware queue.
- Delivery status, retry, templates, attachments, language, school credit and spending limits.
- Parent-child switching for families with multiple learners, consent/preferences and notification history.
- Student/parent timetable, assignments, homework, attendance, published results, report cards, fee statements and receipts.
- Secure teacher-parent messaging with moderation, retention and escalation policy.

### J. Library and learning resources
- Catalogue, ISBN/barcode, copies, categories, authors, suppliers and inventory status.
- Loans, returns, renewals, reservations, overdue notices, configurable fines and lost/damaged items.
- Learner/staff borrowing history, stock audits and library reports.
- Digital learning resource catalogue with access rights and links to lesson plans.

### K. Transport, boarding and school operations
- Transport routes, stops, vehicles, inspections, drivers, conductors, student allocations and route attendance.
- Boarding houses, dormitories, rooms, beds, occupancy, allocation, roll-call, leave/permission and movement history.
- Discipline referrals, incidents, follow-up, interventions, restricted safeguarding and behaviour reports.
- Visitor log, gate pass, student sign-out/pickup authorisation and emergency contacts.
- Sickbay/first-aid visits with tightly restricted health access.
- School assets, stock, inventory movements, procurement requests, purchase orders, suppliers, maintenance and depreciation where configured.
- Optional food service/menu/meal tracking only where a school enables it; no forced canteen workflow.

### L. Reporting, analytics and integrations
- Role-specific dashboards with date/term context, drill-down, saved filters and clear source definitions.
- Academic, attendance, admissions, finance, HR, library, transport, boarding and operations reports.
- PDF/print, CSV/XLSX exports, scheduled reports and report templates with tenant/permission checks and audit.
- Data import centre for learners, guardians, staff, classes, timetables, marks and opening balances; preview, validation, duplicate handling and downloadable row errors.
- Approved UNEB/Ministry/EMIS exchange only after format/API/vendor requirements are confirmed. No invented or unofficial integrations.
- Payment provider adapters, email/SMS adapters, document storage, backups, restore and system health monitoring.
- Data retention, export, deletion/archival policies and evidence of processing.

## 3. Role experience and permission boundaries

| Role | Primary experience | Must not be implicitly allowed |
| --- | --- | --- |
| Platform administrator | Tenant provisioning, subscriptions, health, support requests and audit | Standing access to school learner/finance records |
| School owner | School-wide oversight, configuration, approvals, reports and audit | Bypass approval/audit rules or view restricted health data without permission |
| Headteacher | Academic/attendance oversight, staffing overview, approvals and publication | Routine teacher marks editing |
| HOD (configurable role) | Subject moderation, completion and outlier review | Publishing school-wide results unless separately authorised |
| Teacher | Assigned classes, timetable, lesson plans, attendance, assignments and marks | Other classes, finance, HR or unpublished results outside assignment |
| Bursar | Fees, verified payments, allocation, expenses and reconciliation | Alter marks or confirm unverified provider claims |
| Registrar | Admissions, learner records, enrolment, documents and imports | Silent alteration of submitted marks or ledger postings |
| Parent | Linked children, published results, attendance, assignments, notices and fee account | Other families' records or unpublished marks |
| Student | Own timetable, assignments, attendance and published results | Another learner's information or unpublished results |

Every action requires server-side permission checks and tenant scope. Hiding a button or menu item is not authorization.

## 4. Inter-module contracts that must be tested

- Application accepted → create learner identity/enrolment, create configured fee charge, invite linked guardian.
- Enrolment/class change → update attendance, timetable, assessments, boarding/transport allocations where enabled.
- Verified payment → ledger posting, invoice allocation, receipt, parent notification and dashboard refresh.
- Marks approved/published → report cards, parent/student portal, notifications and analytics.
- Attendance closed → absence follow-up, parent notification and reports.
- Staff assignment change → permissions, timetable, workload and HR history.
- Payroll approved → payslip and Finance ledger posting.
- Learner exit → access/relationship updates, finance clearance, library/asset clearance and transfer documents.
- Every event is versioned, tenant-scoped, idempotent and written to an outbox in the same transaction as its source mutation.

## 5. UI quality bar

- Desktop-first operational shell: persistent navigation, school/context switcher, global search, breadcrumb, task notifications and profile menu.
- Purpose-built dashboards by role; do not reuse one dashboard and merely change the title/KPIs.
- Module pages need clear page title, description, primary action, filters, saved views, useful tables, pagination, bulk actions where safe, contextual detail, and audit/history access.
- Tables need sticky headers where useful, column visibility, sort, search, filters, keyboard focus, loading skeleton, empty state, error/retry and responsive fallback.
- Forms need grouped sections, inline validation, required/optional labels, autosave only where safe, unsaved-change protection and confirmation for consequential actions.
- High-density data entry (attendance and marks) must be keyboard-first, quick on a low-cost laptop and usable on mobile where appropriate.
- Avoid decorative charts without a decision purpose. Every metric needs a clear period and definition.
- Consistent typography, spacing, surface hierarchy, iconography, focus states, contrast and motion restraint.
- All sample data must be visibly synthetic. A demo action must not imply persistence or external payment/notification.

## 6. Delivery sequence and definition of done

**Stage A — UI/product completeness:** design system, role dashboards, full module navigation and realistic end-to-end demo workflows. No backend claims.

**Stage B — secure core:** identity, school tenancy, memberships, permissions, RLS, audit, migrations, module entitlements and onboarding. Prove cross-school isolation in tests.

**Stage C — school MVP:** academic structure, admissions/SIS, staff directory, daily/lesson attendance, assessments/results, fee ledger, reports/imports. Demonstrate a full synthetic school term.

**Stage D — production readiness:** backups/restore, privacy and legal controls, performance, accessibility, security review, monitoring, deployment and pilot training.

**Stage E — expansion:** timetable/planner, portals/communication, AI extraction, offline sync, HR/payroll, library, transport, boarding, inventory/procurement, advanced analytics and country packs.

A feature is **complete** only when its UI, domain rules, validation, server authorization, tenant isolation, audit, persistence, integration contracts, tests, documentation, loading/empty/error states and operational behaviour are implemented. A menu entry, mock table or clickable preview is not completion.
