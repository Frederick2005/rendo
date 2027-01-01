> **Research evidence only.** This file records observed upstream product behaviour and source paths; it is not Rendo architecture or implementation authority. Follow `CLAUDE.md`, `AGENTS.md`, `docs/ARCHITECTURE.md`, `docs/ROADMAP.md` and the current decisions in `docs/DECISIONS.md` for Rendo's stack, security model and phase scope. Older references to Drizzle, legacy branches or previous phase plans are historical and superseded. Do not copy upstream code, schemas, text, assets or distinctive UI; obtain a separate licence review before any reuse.

# OpenEduCat Community Edition — Source Reverse-Engineering Notes

> Status: first-pass source audit, not a claim of feature parity.
>
> Reference repository: `openeducat/openeducat_erp`, branch `19.0`.
> Audited from the public repository tree, module manifests, model/view/report/wizard/security file layout and selected module declarations on 30 December 2026.
> Source: https://github.com/openeducat/openeducat_erp/tree/19.0

## 1. Purpose and boundaries

Rendo is studying the public OpenEduCat Community Edition to understand its real module boundaries, data concepts, user workflows, dependencies, reports, permissions and extension points. Rendo will implement equivalent educational and administrative outcomes in its own TypeScript/TanStack/PostgreSQL architecture.

This is a behavioural and architectural reverse-engineering exercise. It is **not** a plan to copy OpenEduCat's branding, screens, assets, wording, or proprietary Enterprise code. The public Community repository is LGPL-3. If Rendo later elects to reuse any upstream source code rather than independently reimplement behaviour, that reuse requires a separate licence and notices review, including LGPL obligations. This document records source paths for auditability, not permission to copy assets or code indiscriminately.

## 2. What is actually in the public Community repository

The `19.0` repository contains these top-level OpenEduCat modules:

| Public module | Responsibility inferred from source structure |
|---|---|
| `openeducat_core` | Institution, students, faculty, departments, programmes, courses, batches, subjects, academic years/terms, registrations, portal and core reports |
| `openeducat_admission` | Admission registers, individual applications, admission analysis and admission workflow |
| `openeducat_assignment` | Assignment definitions/types, student assignment/submission lines and student-facing assignment linkage |
| `openeducat_attendance` | Attendance types, registers, sessions, sheets, individual lines, attendance reports and attendance wizard |
| `openeducat_classroom` | Classroom records and facility/asset relationships |
| `openeducat_facility` | Facilities and facility lines |
| `openeducat_timetable` | Timing slots, timetable records, faculty linkage, generation wizard, confirmation and student/teacher timetable reports |
| `openeducat_exam` | Exam types/sessions, exams, rooms, attendees, grade configuration, marksheet registers/lines, result lines/templates, hall tickets and marksheets |
| `openeducat_fees` | Fee elements, fee terms/term lines, student fee details, accounting integration and fee analysis |
| `openeducat_library` | Library, media catalogue and units, authors, publishers, tags, purchases, movements, issue/return/reservation queues, barcode and library-card reports |
| `openeducat_activity` | Student activities/activity types and student migration wizard |
| `openeducat_parent` | Parent records and parent-student relationship records; its presence does not by itself prove a complete parent portal is included |
| `openeducat_erp` | Repository-level ERP package/entry point; not a separate functional module in the inspected model/view listing |

The repository tree contains 1,533 entries on the audited branch. The 13 top-level module folders above are the actual public Community source layout; this is not the vendor's much larger advertised module count.

## 3. Module-level source map

### 3.1 Core institution and student information

Primary source areas:
- `openeducat_core/models/student.py`
- `models/faculty.py`, `department.py`, `course.py`, `batch.py`, `subject.py`, `category.py`
- `models/program.py`, `op_academic_year.py`, `op_academic_term.py`, `subject_registration.py`
- `models/student_portal.py`
- `views/student_view.xml`, `faculty_view.xml`, `course_view.xml`, `batch_view.xml`, `subject_view.xml`, `program_view.xml`
- `security/op_security.xml`, `security/ir.model.access.csv`
- Core wizard files for creating student/faculty users and employees, and issuing bonafide certificates
- Reports for student ID cards and bonafide certificates

Rendo capability requirements:
- Maintain a canonical learner record with identity, contacts, guardians, documents, lifecycle state and audit history.
- Maintain staff/faculty records and link them to login identities without conflating employee records with user accounts.
- Configure academic years, terms, programmes, class/course structures, subjects and enrolments.
- Support student movement/progression between academic periods while retaining historical enrolment.
- Provide secure student self-service only for information actually exposed by the school.
- Generate identity and status documents from controlled templates.
- Make bulk import, duplicate detection and validation first-class rather than relying on manual record creation.

### 3.2 Admissions

Primary source areas:
- `openeducat_admission/models/admission.py`
- `models/admission_register.py`
- `views/admission_view.xml`, `views/admission_register_view.xml`
- `report/admission_analysis_report.py`
- `wizard/admission_analysis_wizard.py`
- Admission sequence, parameter data, access-control and demo records

Rendo capability requirements:
- Configure admission campaigns/registers and the intake/programme/class being recruited for.
- Capture applicant and guardian details, previous-school information and supporting documents.
- Track an application through explicit statuses, decisions and responsible staff.
- Convert an accepted applicant into a learner record without re-keying the same data.
- Record admission analysis and cohort outcomes.
- Keep applicant data separate from enrolled-student data until acceptance.

### 3.3 Assignments

Primary source areas:
- `openeducat_assignment/models/assignment.py`
- `models/assignment_type.py`, `assignment_sub_line.py`, `student.py`
- Corresponding assignment, type, submission-line and student views
- Assignment access rules and automated-action data

Rendo capability requirements:
- Define assignment type, subject/class, teacher, instructions, issue date and due date.
- Assign work to a class/cohort or selected learners.
- Track each learner's submission state and submission details.
- Support teacher review/feedback and marks where configured.
- Show students only their own permitted work and teachers only their assigned classes.
- Keep assignment workflows separate from formal examination and report-card publishing.

### 3.4 Attendance

Primary source areas:
- `openeducat_attendance/models/attendance_type.py`
- `attendance_register.py`, `attendance_session.py`, `attendance_sheet.py`, `attendance_line.py`, `student.py`
- Attendance register/session/sheet/line views
- `controllers/app_main.py`
- Student attendance wizard and attendance report
- Attendance security rules and access-control CSV

Rendo capability requirements:
- Configure attendance types and registers against academic groups.
- Create dated attendance sessions/sheets and record individual learner statuses.
- Support class-level marking, corrections and attendance reporting.
- Distinguish daily attendance from lesson/session attendance; Rendo must not collapse these into one ambiguous field.
- Record who took attendance, when it was submitted and who amended it.
- Provide authorised absence/leave reasons and controlled corrections.
- Provide low-bandwidth/mobile capture and explicitly designed offline sync with conflict handling.
- Derive attendance percentages and absence lists from the underlying records.

### 3.5 Timetables, classrooms and facilities

Primary source areas:
- `openeducat_timetable/models/timetable.py`, `timing.py`, `faculty.py`
- Timetable generation, session confirmation and timetable report wizards
- Student and teacher timetable reports
- `openeducat_classroom/models/classroom.py`, `asset.py`, `facility_line.py`
- `openeducat_facility/models/facility.py`, `facility_line.py`

Rendo capability requirements:
- Configure periods/time slots, school days, breaks and academic calendars.
- Assign class, subject, teacher and room to a timetable slot.
- Detect teacher, room and class conflicts before publishing.
- Generate draft timetables, allow manual adjustments and publish approved versions.
- Display separate learner/class and teacher timetables.
- Manage classrooms, capacities, facilities and their associated assets.
- Track facility availability and prevent double-booking.

### 3.6 Examinations and results

Primary source areas:
- `openeducat_exam/models/exam_type.py`, `exam_session.py`, `exam.py`
- `exam_room.py`, `exam_attendees.py`
- `grade_configuration.py`, `marksheet_register.py`, `marksheet_line.py`
- `result_line.py`, `result_template.py`
- Held-exam and room-distribution wizards
- Exam ticket and student marksheet reports
- Exam access-control and security files

Rendo capability requirements:
- Configure exam types/sessions, exam timetable, rooms and candidate lists.
- Register subject-level marks against the correct learner, class, academic period and assessment.
- Configure grading scales and result templates with versioned rules.
- Validate maximum marks, missing marks, absent statuses and duplicate entries.
- Separate mark entry, moderation, approval and publication permissions.
- Generate candidate lists, seating/room allocations, hall tickets, marksheets and report cards.
- Preserve published results; corrections require reason, authority and an auditable amendment/republication path.
- Keep continuous assessment and formal examinations distinct but composable into final results.

### 3.7 Fees and finance

Primary source areas:
- `openeducat_fees/models/fees_element.py`
- `models/fees_terms.py`, `student.py`, `course.py`
- Fee-term, fee-element, student and course views
- Fees analysis report and fee detail/term selection wizards
- Accounting dependency and fee access-control files

Rendo capability requirements:
- Define fee categories/elements, fee schedules and term-based instalments.
- Assign fee obligations to a learner based on class/programme and effective dates.
- Track billed, paid, outstanding, overdue, waived and adjusted balances.
- Issue receipts and maintain a traceable allocation of payments to fee obligations.
- Support discounts, scholarships, penalties and authorised waivers as explicit transactions.
- Reconcile provider-confirmed payments and handle unmatched/duplicate/failed callbacks.
- Rendo's architecture rule remains: payment providers settle directly to the school; Rendo records and reconciles and does not hold school funds.
- Preserve posted financial records and use reversals/adjustments rather than silent edits.

### 3.8 Library

Primary source areas:
- `openeducat_library/models/library.py`, `media.py`, `media_unit.py`
- `media_type.py`, `author.py`, `publisher.py`, `tag.py`
- `media_movement.py`, `media_purchase.py`, `media_queue.py`
- Student/faculty/account integration
- Issue, return and reservation wizards
- Barcode, library-card and student-card reports

Rendo capability requirements:
- Maintain a catalogue with title, authors, publisher, type/category, tags and identifiers.
- Track multiple physical copies/units and their condition/availability.
- Issue, renew and return items to authorised members.
- Manage reservations/queues and overdue items.
- Configure loan periods, limits, fines and exemptions.
- Track acquisitions/purchases and stock movement.
- Generate barcode labels and member/library cards.
- Support both learner and staff borrowing where school policy allows.

### 3.9 Activities and parent relationships

Primary source areas:
- `openeducat_activity/models/activity.py`, `activity_type.py`, `student.py`
- Activity views and student migration wizard
- `openeducat_parent/models/parent.py`, `parent_relationship.py`
- Parent relationship views and access-control files

Rendo capability requirements:
- Record student participation in school activities and activity categories.
- Maintain guardian/parent identities and explicit relationships to one or more learners.
- Validate relationship and contact permissions before exposing learner information.
- Support authorised guardian access as a separate product workflow; do not assume the Community source includes the Enterprise parent portal.
- Provide clear consent, communication preferences and access revocation.

## 4. Cross-cutting implementation patterns visible in the source

The module manifests and file tree show recurring patterns:
- Each module declares dependencies on other modules, so installation order and shared ownership matter.
- Models define the business records; XML views define list/form/search/menu/report interfaces.
- Security is split between model access-control CSVs and record-rule XML.
- Wizards handle multi-step operations such as attendance entry, exam room allocation, report selection and fee reporting.
- Reports are separate report models/templates, not merely dashboard counters.
- Demo data and module tests exist in several modules and should be studied for intended relationships and edge cases.
- Odoo's ORM, accounting, HR, contacts, website and portal are foundational dependencies. Rendo must reproduce the required business outcomes, not the Odoo framework internals.

## 5. Community scope versus marketing claims

For this engineering audit, the public GitHub branch is the implementation evidence. Marketing pages are useful for edition positioning but are not proof that a capability is present in the public Community source.

The vendor's official edition comparison currently describes Community as covering the core SIS, admissions, fees, library and basic attendance/exams/assignments/timetable, and explicitly places the full LMS, central gradebook, AI suite, proctoring, virtual classroom, hostel, transport, alumni, placement, thesis, CRM, parent portal and KPI dashboards in Enterprise:
- https://www.openeducat.org/compare-editions/
- https://github.com/openeducat/openeducat_erp/tree/19.0

The source repository also contains `openeducat_parent`, but a parent/guardian data model is not equivalent to a fully featured parent portal. Likewise, the presence of assignments does not prove a full LMS, and exam result/marksheet models do not prove the Enterprise central gradebook.

## 6. Rendo implementation translation

Rendo must not reproduce the Odoo module structure one-for-one. Map the behaviours into Rendo's domain modules and shared services:

| OpenEduCat source domain | Rendo bounded context |
|---|---|
| Core student/faculty/program/course/batch/subject | Identity, people, students, staff, academics |
| Admission | Admissions |
| Attendance | Attendance |
| Timetable/classroom/facility | Scheduling and facilities |
| Exam/marksheet/result | Assessments and examinations |
| Fees | Finance and payments ledger |
| Library | Library |
| Assignment/activity | Teaching and student life |
| Parent relationship | Guardians and portals |

Implementation constraints:
1. PostgreSQL + Drizzle migrations; strict TypeScript.
2. School tenant context is resolved server-side from authenticated membership; never trust a browser-supplied school ID.
3. Tenant-scoped data uses the approved tenant/RLS conventions.
4. Every write validates role, scope, state transition and input on the server.
5. Posted finance and published results are immutable; corrections are auditable.
6. Every consequential action creates an audit event.
7. Offline actions are explicitly allow-listed and reconciled on sync.
8. Demo data must be synthetic and clearly separated from production records.
9. Every workflow needs normal, invalid, unauthorised and cross-tenant tests.
10. Do not show a module as complete merely because its navigation item or screen exists.

## 7. Reverse-engineering work still required

This first pass establishes the public module inventory and source map. Before claiming detailed parity, inspect and record:
- Every model's fields, computed values, constraints, state transitions and relational cardinalities.
- Every form/list/search view and its actions, filters, grouping and status decorations.
- All record rules, access-control rows and role assumptions.
- Every wizard's input validation and side effects.
- Every report's data query and calculation rules.
- Tests, demo fixtures and known issues for each module.
- Import/export formats and any mobile/controller endpoints.
- Dependency and upgrade/migration behaviour.

Then create Rendo acceptance tests from observed behaviour, not from marketing copy.

## 8. First implementation order

1. Core learner/staff/guardian and academic structure.
2. Admissions-to-enrolment conversion.
3. Class and lesson attendance.
4. Timetable, rooms and conflict checks.
5. Assessment/exam entry, moderation and publication.
6. Fee obligations, receipts, balances and provider reconciliation.
7. Library catalogue, circulation and fines.
8. Assignments and activities.

Each slice must be implemented end-to-end with the Rendo UI, server actions, database schema, permissions, audit trail, tests and realistic synthetic demo data before moving to the next slice.
