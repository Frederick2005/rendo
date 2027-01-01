> **Research evidence only.** This file records observed upstream product behaviour and source paths; it is not Rendo architecture or implementation authority. Follow `CLAUDE.md`, `AGENTS.md`, `docs/ARCHITECTURE.md`, `docs/ROADMAP.md` and the current decisions in `docs/DECISIONS.md` for Rendo's stack, security model and phase scope. Older references to Drizzle, legacy branches or previous phase plans are historical and superseded. Do not copy upstream code, schemas, text, assets or distinctive UI; obtain a separate licence review before any reuse.

# Rendo competitor feature coverage ledger

**Status:** evidence-backed first-pass feature inventory; implementation mapping is not complete.
**Snapshots:** Gibbon `GibbonEdu/core@v31.0.00` (tree `e4152124becf3119a0bfa45cf6a11cfce97784b8`) and Frappe Education `frappe/education@develop` (tree `ea7270bd02d68fca8329cb5afe609747dc942edb`).
**Purpose:** identify the functional capabilities Rendo should evaluate and build independently. This is not a promise to reproduce every upstream feature or a statement that every upstream code line has been manually read.

## What the repository-wide inventory established

| Area | Gibbon core | Frappe Education |
|---|---:|---:|
| Recursive tracked tree | 3,860 files / 430 directories | 870 files / 181 directories |
| Tree API truncated? | No | No |
| Main code | 2,659 PHP; 605 JS | 416 Python; 112 JS; 36 Vue |
| Test files/area | 486 tracked files under tests | Doctype/controller tests distributed in app |
| Domain structure | 28 functional module directories; 24 core modules registered in the SQL seed | 124 DocType-related JSON files (including test fixtures), 12 report directories, API, web form, workspace, print format and patch areas |
| Database | MySQL schema and demo seed in repository | DocType metadata and migrations/patches; actual persistence is provided by Frappe Framework / ERPNext |
| Licence | GPL-3.0 | GNU GPL V3 (exact wording in root `license.txt`; `education/hooks.py` also declares `app_license = "GNU GPL V3"`) |
| Important dependency boundary | Additional modules and themes are separate repositories | `hooks.py` declares `required_apps = ["erpnext"]` |

A repository tree inventory covers every tracked path in the pinned snapshots. It is not equivalent to reading every line of every PHP/Python/JS file. The source-level review below covers domain schemas, selected controllers, API paths, report definitions, module directories, SQL action registry, application hooks, README/dependency manifests and selected workflow implementations. The exhaustive file-by-file semantic review remains an explicit task.

## 1. Gibbon core: module-level feature inventory

The Gibbon tree has these functional module directories. The names below are source-tree module groupings, not a claim that every folder is a separately licensed or enabled product.

| Module | Capabilities to capture in Rendo |
|---|---|
| Activities | Activity programme catalogue, categories, enrolment/registration, participant lists, attendance sheets and activity management |
| Admissions | Public application forms, application review, acceptance/rejection, applicant-to-student progression, admissions fee/payment workflow and admissions settings |
| Attendance | Person, form-group, course/class and ad-hoc attendance; future absences; self-registration; attendance corrections/history; absence and missing-register reports |
| Behaviour | Behaviour observations, multiple-student entry, categories/types, follow-up, letters, behaviour patterns and student history |
| Calendar | Event types, event creation/edit/delete, participants, staff assignment, notifications and school-wide calendar |
| Crowd Assessment | Peer assessment, discussion and feedback |
| Data Updater | Family, personal, medical and finance data update requests, approval/management and change notifications |
| Departments | Department, course and class views; departmental resources and exports |
| Finance | Billing schedules, invoices, payments, budgets, budget cycles, receipts, finance data and related reports |
| Form Groups | Form-group lists/details, tutor and group membership views |
| Formal Assessment | Internal and external assessment definitions, data entry, student results and assessment reporting |
| Individual Needs | Individual-needs records, investigations, support plans, assistants, archive and parent access |
| Library | Catalogue, browsing, lending, sign-out, renewals, returns, categories and catalogue management |
| Markbook | Class mark columns, grade entry, multi-column creation, weighting, targets, visibility, views and exports |
| Messenger | Messages, message wall, groups, mailing lists, recipients, canned responses and communication workflows |
| Planner | Lesson planning, unit planning/deployment, curriculum outcomes/mapping, resources, deadlines and planner autosave |
| Reports | Report writing, student report cycles, PDF generation, report archives, bulk upload, report templates and data quality checks |
| Rubrics | Rubric construction, rows/columns/cells, duplication, visualisation and assessment use |
| School Admin | Academic years/terms, days, special days, year groups, form groups, houses, facilities, school-specific settings and custom fields |
| Staff | Staff profiles, applications, absences/leave, approvals, coverage, job applications, staff records and staff dashboards |
| Student Alerts | Student alerts, status, management, class/form-group reports and profile integration |
| Students | Student profiles, applications, enrolment, medical/first-aid data, family links, student data and profile views |
| System Admin | System settings, active sessions, cache, modules, themes, custom fields, data retention, notifications, file/upload tracking and system maintenance |
| Timetable | Timetable views, room/facility availability, space booking, space changes and student enrolment views |
| Timetable Admin | Courses/classes, course enrolment, timetable construction, timetable columns, date mapping and enrolment synchronisation |
| Tracking | Student progress data points and graphing |
| User | User profile preferences, photo and form-related utilities |
| User Admin | User/family/role/permission management, application form settings, districts, family links and personal-data settings |

### Gibbon database/action registry evidence

The Gibbon SQL seed defines the module/action permission registry. The v31 seed includes 24 core module records and 240 action records. Actions include URL groups, menu placement, descriptions/categories and default role permissions. Rendo should model permissions at a stable capability/resource level, not copy Gibbon's URL-based action identifiers.

### Gibbon platform capabilities outside an individual module

- Role-based access for administrators, staff, teachers, students, parents and support users, with action-level permissions.
- Module activation and configurable menu categories.
- Custom fields and form-builder workflows.
- User, family and student/staff profile relationships.
- Import/export and report archive workflows.
- Email, messaging and SMS-related integration surfaces.
- OAuth and two-factor authentication dependencies.
- PDF/document generation, calendar feeds, file upload tracking and notifications.
- School year/date/time localisation, currency and language support.
- Themes and extension modules.

### Gibbon scope boundary

The Gibbon core README explicitly says modules and themes are also provided separately. The core repository is therefore not the entire Gibbon extension ecosystem. The public Extend catalogue lists separate projects such as Alumni, ATL, Badges, BigBlueButton, Class Enrolment, Flexible Learning, Mastery Transcript, Moodle and Policies. These separate repositories need a separate audit if Rendo wants feature parity with the wider Gibbon ecosystem.

## 2. Frappe Education: DocType and workflow inventory

The repository contains 124 DocType-related JSON files including test fixtures. The following is a grouped inventory of the domain models present in the tree.

### Academic structure and curriculum
- Academic Plan, Academic Year, Academic Term, Intake Year.
- Program, Program Level, Course, Course Activity, Course Topic, Topic, Topic Content, Article.
- Subject, Course Subject, Subject Registration, Subject Registration Subject.
- Course Enrollment, Course Enrollment Subject, Student Batch Name.
- Faculty, Allowed Department, Area of Study, Area of Specialization.
- Campus, Building, Floor, Room, Facility, Room Facility, Room Booking.
- Subject Schedule, Subject Scheduling Tool and Subject Scheduling Tool Slot.

### Admissions
- Admission Register, Admission Register Course, Admission Template, Admission Template Document, Admission Template Question.
- Admission Document Type, Admission Eligibility Rule, Admission Interview, Admission Interview Panel.
- Student Applicant, Student Applicant Answer, Student Applicant Document.
- Student Admission, Student Admission Program.

### Student and guardian lifecycle
- Student, Guardian, Guardian Student, Student Guardian, Student Sibling / Student Siblings.
- Student Category, Student Language, Student Log.
- Student Attendance, Student Attendance Tool, Student Leave Application.
- Student Promotion, Student Promotion Student.
- Student Report Generation Tool, Student Applicant and student portal-related workflows.

### Assessment and learning
- Assessment Group, Assessment Plan, Assessment Result, Assessment Result Tool, Assessment Type.
- Grade Book, Grade Book Subject, Grade Book Assignment Component, Grade Book Attendance Component.
- Grade Template, Course Grade Template, Grade Template Assignment Weight, Grade Template Attendance Weight.
- Grading Scale, Grading Scale Interval, Assignment Type.
- Quiz, Quiz Activity, Quiz Question, Quiz Result, Question.
- Skill, Skill Type, Skill Level, Self Assessed Skill, Technical Skill.

### Fees and payments
- Fee Category, Fee Category Default, Fee Component, Fee Plan, Fee Plan Detail.
- Fee Schedule, Fee Schedule Details, Fee Schedule Program, Fee Schedule Student Batch.
- Fee Structure, Fee Term, Fee Term Schedule, Fees, Payment Record.

### Boarding and ceremonies
- Hostel, Hostel Room, Hostel Bed, Hostel Allocation, Hostel Allocation Invoice.
- School House.
- Ceremony, Ceremony Document, Ceremony Document Item, Ceremony Document Type, Ceremony Guest Item, Ceremony Program, Ceremony Registration, Ceremony Registration Item.

### Configuration and other models
- Education Settings, Options, Student Batch Name, Student Category, campus/facility models and linked child tables.

### Frappe Education reports found in the repository

- Absent Student Report
- Assessment Plan Status
- Assessment Statistics
- Course Wise Assessment Report
- Final Assessment Grades
- Grade Book Statistics
- Hostel Occupancy
- Program Wise Fee Collection
- Student and Guardian Contact Details
- Student Batch Wise Attendance
- Student Fee Collection
- Student Monthly Attendance Sheet

### Frappe Education user-facing surfaces and APIs

- Education Desk workspace and sidebar configuration.
- Student Applicant public web form and admissions portal.
- Student portal, including timetable, attendance, grades and fee/payment information (as described by the project README).
- Admission applicant APIs: open registers, application form, create/list/read/save application, upload/submit and offer/interview workflow.
- Education APIs: course lookup, enrolment conversion, attendance checks and marking, student/guardian lookup, batch roster and fee structure/component/schedule lookup.
- Report generation and admission offer-letter print format.
- Scheduled/background work, document events, permissions, install hooks and versioned patches.
- Vue frontend assets are present in the repository; the application also uses Frappe Framework's Desk, DocType and client-script conventions.

### Frappe workflow details confirmed from controller review

- Student validation includes dates, user linkage, uniqueness and applicant status; student records link to ERPNext customer records.
- Attendance validates required batch/schedule, date boundaries, student, duplicates and holidays.
- Subject scheduling validates batches, dates, slot overlap and supports rescheduling.
- Fee schedules calculate amounts, validate fee components/structures and generate fees, Sales Invoices or Sales Orders depending on configuration.
- Hostel allocation validates academic periods, bed capacity/gender/overlap, locks beds/students, handles check-in/out and generates term-based invoices.
- Student promotion supports Promote, Repeat, Leave and Graduate outcomes, background processing, capacity/course validation and partial-failure retry paths.
- Applicant portal APIs explicitly constrain applicant-editable fields and verify ownership before writes that bypass normal staff permissions.
- Education's application-level permission hook allows Administrator or Education Manager; record-specific permissions and query conditions are also configured for applicant and interview records.

## 3. Capabilities inherited from dependencies — do not misattribute

Frappe Education declares ERPNext as a required app. Its Education repository is not a standalone implementation of the whole ERPNext platform.

Evaluate the following as dependency-provided or integration capabilities rather than assume they are fully implemented in the Education repository:
- General ledger, accounting, sales invoices, payment entry and financial statements.
- Inventory, procurement, suppliers and stock ledger.
- ERPNext customer records and company/currency defaults.
- Frappe authentication, user/role model, Desk, document lifecycle, background jobs, notifications and website infrastructure.

Likewise, Gibbon extensions listed in its Extend catalogue are not all present in the Gibbon core repository.

## 4. Rendo implementation mapping

Rendo currently has frontend preview workspaces for school administration, students, admissions, staff/HR, academics, attendance, examinations, finance, communications, approvals, reports, settings, library, transport, boarding and inventory/procurement. These interfaces are not evidence of completed backend functionality.

| Capability group | Rendo current evidence | Required Rendo implementation |
|---|---|---|
| Multi-school tenancy, identity, RBAC, module switches, audit | Initial PostgreSQL schema migration on feature branch; not yet validated against CI | Complete Drizzle schema/migrations, auth, membership resolution, server permissions, RLS integration tests, owner onboarding |
| Student records and family/guardian | Preview only | Full student lifecycle, guardians, siblings, categories, languages, medical/first aid, documents, history, data-change requests |
| Admissions | Preview only | Public application, configurable forms, required docs, eligibility, fees, interviews, review pipeline, offer/accept/reject, convert to enrolled student |
| Academic years, terms, classes, courses, subjects | Preview only | Year/term lifecycle, curriculum, course/subject offerings, cohorts, class lists, promotion/repeat/graduation |
| Timetable and scheduling | Preview only | Conflict-aware schedule generation, teacher/room constraints, substitutions, room bookings, calendars, printable/mobile views |
| Attendance | Preview only | Class and lesson attendance, daily/form-group register, absent/late/leave/exempt states, correction approvals, audit, offline-capable teacher capture, parent notifications |
| Assessments and marks | Typed marks-entry frontend prototype; synthetic data and in-memory state | Assessment plans, weighted columns, grade scales, rubrics, bulk entry/import, moderation, approval, publication, report cards, audit and transactional batch submission |
| Learning/planner/LMS | Partial academic preview only | Lesson plans, unit/curriculum mapping, resources, homework/assignments, quizzes, content, peer assessment where useful |
| Student support and behaviour | Alerts preview only | Behaviour observations, incidents, follow-up, support/IEP plans, investigations, medical alerts and controlled access |
| Staff and HR | Preview only | Staff profiles, faculty/subjects, contracts/qualifications, leave/absence, approvals, cover/substitution, staff applications, payroll only if explicitly scoped |
| Finance | Preview only | Fee structures, schedules, invoices, allocation, receipts, partial payments, reversals, discounts/scholarships, balances, reconciliation, financial reporting and payment-provider integrations without Rendo custody of funds |
| Library | Preview only | Catalogue, copies, lending, return, renewals, reservations, fines and reports |
| Boarding | Preview only | Hostel, rooms/beds, allocations, occupancy, check-in/out, billing and parent communication |
| Facilities and transport | Preview only / transport beyond both core repos | Campus/buildings/rooms/facilities, room bookings, vehicles/routes/stops, student allocations and safety checks |
| Activities, events, houses and ceremonies | Not evidenced as complete | Activities catalogue/registration, calendars, event participants, houses, ceremonies, awards/badges |
| Communications | Preview only | Message wall, targeted messages, templates, groups, mailing lists, email/SMS/push providers, consent and delivery audit |
| Reports and documents | Preview only | Report builder/templates, student reports, PDF, exports, archives, bulk uploads, report approval/publication and data quality checks |
| Admin/configuration | Preview only; initial module catalogue exists in migration | School settings, custom fields/forms, roles/permissions, module settings, imports, retention, sessions, audit viewer, file tracking, notifications, themes/branding |
| Integration/API | No production integrations evidenced | Versioned APIs, webhooks, idempotency, import/export, UNEB/EMIS mapping, payments, identity and messaging providers |
| Analytics | Preview only | Attendance/academic/finance dashboards, cohort tracking, early-warning signals with explainability and human oversight |

## 5. Product priorities for Uganda

Build the shared foundations once, then deliver modules in school-operational order:

**P0 — required before any real school records**
- Tenant isolation, identity, authentication, memberships, RBAC, audit, backup/restore, privacy controls, file access isolation, import validation and secure server actions.
- School onboarding, academic year/term setup, school structure, student/guardian/staff records.

**P1 — daily school operations**
- Admissions, enrolment, class lists, timetable, teacher registers, attendance, assessments/marks, approval/publication, fees/invoices/receipts, parent communication and essential reports.
- Work on low-end Android phones and unreliable connections; support bulk imports and spreadsheet/photo-assisted data capture with human review.

**P2 — school management breadth**
- HR/leave/cover, library, boarding, behaviour/support, activities, calendar, facilities, procurement/inventory, advanced reporting and student/parent self-service.

**P3 — integrations and advanced tools**
- UNEB/Ministry EMIS exchange once official specifications and approval requirements are confirmed; external payment and messaging providers; learning integrations; configurable workflow automation and advanced analytics.

## 6. Quality bar: what counts as “captured” and “built”

A menu item or a database table is not a finished feature. For every feature Rendo adopts, the ledger must eventually link to:
1. User stories and actor/role permissions.
2. Data model, constraints and migration.
3. Server-side command/query and validation.
4. UI workflow, including mobile and accessibility behaviour.
5. Audit events and tenant isolation.
6. Unit, integration, tenant-security and end-to-end tests.
7. Reports, imports/exports, notifications and failure/retry handling where relevant.
8. Documentation and migration/upgrade path.

Do not call a feature complete until the workflow is implemented and tested end to end. Mark features as **adopt**, **improve**, **defer** or **reject**, with a reason and upstream evidence path.

## 7. Licensing and provenance warning

Gibbon's reviewed repository declares GPL-3.0. Frappe Education's root `license.txt` says **GNU GPL V3**, and its `education/hooks.py` repeats that application licence label. Preserve the exact repository wording when describing Frappe Education; both are GPL version 3 family licences, but this is not a licence compatibility opinion. This ledger records functional ideas and public interface behaviour; it does not authorise copying code, SQL schemas, assets, text, or distinctive UI. Rendo's implementation must remain independently authored unless the company deliberately obtains legal advice and chooses a compatible reuse strategy. Review transitive dependency licences and any separately audited Gibbon extensions before reuse or distribution.

## 8. Remaining audit work — not yet complete

- [x] Recursive tracked-file inventory for both pinned snapshots; both Git tree responses were non-truncated.
- [x] Root README, licence and principal dependency manifests reviewed.
- [x] Gibbon module directories and SQL module/action registry inspected.
- [x] Frappe DocType/report/API/workspace/web-form/patch surfaces inventoried.
- [x] Selected source workflows inspected across attendance, assessment, fees, hostel, scheduling, admissions and promotion.
- [ ] Exhaustive line-by-line semantic review of all first-party Gibbon PHP/JS and Frappe Python/JS/Vue source.
- [ ] Review every test and fixture for additional undocumented business rules.
- [ ] Review every integration, webhook, scheduled job, notification, import/export and permission branch.
- [ ] Review Gibbon's separate extension repositories if ecosystem parity is required.
- [ ] Build a source-path-to-Rendo-test traceability matrix for every adopted capability.
- [ ] Have a licence specialist review GPL implications before any upstream code or asset reuse.

This document is an evidence-backed inventory and product plan, not a claim that the exhaustive audit is finished.
