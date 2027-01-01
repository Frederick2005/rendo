> **Research evidence only.** This file records observed upstream product behaviour and source paths; it is not Rendo architecture or implementation authority. Follow `CLAUDE.md`, `AGENTS.md`, `docs/ARCHITECTURE.md`, `docs/ROADMAP.md` and the current decisions in `docs/DECISIONS.md` for Rendo's stack, security model and phase scope. Older references to Drizzle, legacy branches or previous phase plans are historical and superseded. Do not copy upstream code, schemas, text, assets or distinctive UI; obtain a separate licence review before any reuse.

# Competitor source and workflow deep-audit log

**Status:** in progress. This file records source files actually inspected in the current deep-review pass. It does not claim that every source file or test in either repository has been read.

## Immutable upstream snapshots

- Gibbon: `GibbonEdu/core@v31.0.00`, tree `e4152124becf3119a0bfa45cf6a11cfce97784b8`.
- Frappe Education: `frappe/education@develop`, tree `ea7270bd02d68fca8329cb5afe609747dc942edb`.

The recursive trees are complete (not truncated). Counts: Gibbon 3,860 tracked files, including 2,659 PHP and 605 JS; Frappe Education 870 tracked files, including 416 Python, 112 JS and 36 Vue. Gibbon has 486 tracked test-area files; Frappe Education has 80 Python test files. File counts include non-source assets and fixtures. A complete tree is an inventory, not a semantic audit.

## 1. Frappe Education: additional source paths inspected

| Source path | Behaviours and safeguards confirmed | Rendo implications |
|---|---|---|
| `education/education/doctype/student/student.py` | Student date validation (DOB cannot be future or after joining; joining cannot exceed leaving); linked-user validation; uniqueness; applicant status update; ERPNext Customer linkage; course/program enrolment helpers. | Model student identity separately from login identity; enforce lifecycle date invariants on server; use explicit guardian/contact relationships; avoid silently creating billing identities without a clear finance policy. |
| `education/education/doctype/student_attendance/student_attendance.py` | Required-field checks; no future attendance; schedule-derived date; batch/date validation; student membership validation; duplicate detection; holiday checks. | Rendo attendance needs unique constraints and server validation for learner, school, class/session, date and register type; offline sync must resolve duplicate/conflicting submissions deterministically. |
| `education/education/doctype/student_attendance_tool/student_attendance_tool.py` | Attendance tool reads a class/batch roster from schedule context. | Provide a fast roster-based mobile register, but validate every submitted learner against the authoritative class roster server-side. |
| `education/education/doctype/student_promotion/student_promotion.py` | Draft/submitted/cancelled lifecycle; target register and course validation; capacity checks; outstanding-payment checks; background processing; duplicate-job prevention; failed-row retry; promote/repeat/leave/graduate handling is reflected in promotion data model/workflow. | Promotion must be a controlled batch operation with preview, approvals, idempotency, row-level outcomes, retries and an immutable audit trail. Do not implement as a blind bulk class update. |
| `education/education/doctype/subject_scheduling_tool/subject_scheduling_tool.py` | Required slot validation; disabled-batch check; date-range validation; weekly slot requirements; overlap detection and schedule creation/deletion. | Scheduling must validate teacher, class, room, date and time collisions; return actionable conflict details and preserve a change history. |
| `education/education/doctype/fee_schedule/fee_schedule.py` | Fee component validation; compare schedule total against fee structure; asynchronous generation; student-specific fee creation; invoice/order generation paths. | Separate fee plan, charge, invoice, payment and allocation. Fee generation needs preview, idempotency, per-student exceptions and reconciliation. |
| `education/education/doctype/fees/fees.py` | Fee validation is tied to course enrolment; submit/cancel hooks and GL-entry lifecycle. | Rendo should use immutable financial events, controlled reversals and a payment-provider integration boundary. Do not mutate paid balances as a shortcut. |
| `education/education/doctype/hostel_allocation/hostel_allocation.py` | Academic-period and date validation; bed/gender/overlap checks; locks bed and student in consistent order to avoid deadlocks; billing periods, invoices, check-in/out and occupancy refresh. | Boarding needs concurrency-safe allocation, capacity constraints, explicit stay lifecycle and billing separation. |
| `education/api/admissions.py` | Applicant portal endpoints for open registers, create/read/save/submit, upload, offer response, withdrawal and interviews; blocks edits after submission; verifies ownership; validates allowed file type and size. | Public admissions must use a narrow applicant-owned API, signed/controlled uploads, server-side ownership checks, rate limits, file scanning and a clear post-submit correction workflow. |
| `education/api/permissions.py` | App-level permission gate allows Administrator or Education Manager; separate record/query permissions are part of the broader permission setup. | Rendo must combine tenant membership, role/capability and record-level policy checks; a module-level role gate alone is insufficient. |

### Frappe test-suite inventory

The complete tree contains 80 Python test files under DocType folders (plus test utility and JSON fixtures). The first ten inspected test modules include `academic_plan`, `academic_term`, `academic_year`, `admission_interview`, `admission_register`, `area_of_specialization`, `area_of_study`, `article`, `assessment_group` and `assessment_plan`. Test conventions are not uniform: some tests are inherited/base test scaffolds or rely on fixture records, so counting test methods alone undercounts coverage. The remaining 70 test modules and fixture files still require semantic review.

## 2. Gibbon: additional source paths inspected

| Source path | Behaviours and safeguards confirmed | Rendo implications |
|---|---|---|
| `modules/Admissions/applicationFormProcess.php` | Stores application form context and account identity; invokes form-builder validation; handles file-upload partial failures and redirects with validation errors. | Admissions forms need server-owned form context, validation summaries and explicit upload failure recovery. |
| `modules/Admissions/applications_manage_acceptProcess.php` | Checks action-level permission before processing acceptance; uses application form storage/context. | Acceptance and student conversion are privileged, auditable state transitions, not simple status toggles. |
| `modules/Attendance/attendance_take_byCourseClassProcess.php` | Checks action accessibility and school-open-day condition before attendance writes. | Attendance should reject invalid school dates and enforce role/class assignment before persistence. |
| `modules/Markbook/markbook_edit_addMultiProcess.php` | Checks action permission and creates multiple markbook columns with weighting, attainment/effort scales, rubric references, visibility flags, term and creator/editor metadata. | Assessments need reusable columns/components, grading-scale and rubric references, student/parent visibility policy and audit metadata. |
| `modules/Planner/planner_addAutoSave.php` | Checks access before planner autosave endpoint. | Autosave is a useful UX pattern, but Rendo must add optimistic concurrency/versioning, tenant and ownership checks, and clear save status. |
| `modules/Finance/invoices_manage_addProcess.php` | Supports invoices to families and companies, scheduled/ad-hoc billing, invoice-fee line items, due dates, invoice updates and differentiated processing outcomes. | Billing party can be guardian/family or sponsor/company; model payer separately from learner and preserve invoice line-item snapshots. |
| `modules/Finance/expenses_manage_addProcess.php` | Requires explicit expense-management permission; stores budget/cycle, cost, payment details and approval/payment log events. | Expenses require budget controls, approval states, payment recording and append-only activity history. |

The above is a targeted additional pass, not all Gibbon source paths. Gibbon has 486 tracked test-area files; its acceptance suite covers many module workflows, and each test must be read to distinguish tested behaviour from merely named coverage.

## 3. Cross-repository engineering conclusions

1. **Permission checks must be server-side and layered.** Gibbon checks action accessibility at the request boundary. Frappe combines app, document and query permission paths. Rendo needs tenant scope + membership + capability + record policy on every query and command.
2. **Bulk operations need explicit state machines.** Assessment, promotion, invoice generation and admissions all have meaningful draft/submit/approve/cancel or retry semantics. Use transactional commands, idempotency keys, row-level outcomes and audit records.
3. **Financial data needs a ledger-like model.** Fee structures, generated charges, invoice lines, payments, allocations, reversals, sponsors and expenses are distinct concepts. Rendo must not treat a payment provider's confirmation as a mutable balance field.
4. **Operational date rules are domain-specific.** Attendance, school days, academic terms, promotion windows and hostel stays need centralised calendar rules and timezone-safe school-local dates.
5. **Offline support must not weaken integrity.** Mobile attendance and marks capture can queue locally, but server sync must revalidate roster membership, dates, duplicate submissions, user authority and version conflicts.
6. **Uploads are part of the workflow security boundary.** Admissions upload validation demonstrates file type/size constraints; Rendo also needs content scanning, private object storage, tenant-bound download authorization and retention/deletion policies.
7. **Concurrency is a product feature.** Hostel allocation locks related records to avoid double booking. Rendo should use database constraints and transactions for room/bed booking, timetable slots, enrolment capacity and financial posting.
8. **Do not inherit dependency features by assumption.** ERPNext supplies accounting/customer infrastructure used by Education; Rendo should decide which finance capabilities are native, integrated or out of scope.

## 4. Remaining work required before calling the audit complete

- [ ] Read and classify all remaining Gibbon first-party PHP and JS files, not just the module entry points.
- [ ] Read all 486 Gibbon test-area files, separating acceptance scenarios, fixtures, helpers and actual assertions.
- [ ] Read all remaining Frappe first-party Python, JS and Vue files, including hooks, reports, APIs, patches, web forms, workspace and frontend components.
- [ ] Read all 80 Frappe Python tests and relevant JSON fixtures; map each test to rules and known gaps.
- [ ] Trace all external integrations, scheduled jobs, notifications, import/export handlers, permissions and background workers in both projects.
- [ ] Audit Gibbon extension repositories separately if Rendo is intended to match the wider extension ecosystem.
- [ ] Complete source-path → capability → Rendo workflow → Rendo test traceability.
- [ ] Review Gibbon's GPL-3.0 declaration, Frappe Education's root `license.txt` wording (GNU GPL V3), and transitive dependency licences with qualified counsel before any code or asset reuse.

## 5. Legal and independence boundary

Gibbon's reviewed repository declares GPL-3.0. Frappe Education's [root `license.txt`](https://github.com/frappe/education/blob/develop/license.txt) says **GNU GPL V3** (also repeated as `app_license = "GNU GPL V3"` in `education/hooks.py`). This is the exact wording found in the Frappe Education repository, not a claim that its file contains the SPDX string `GPL-3.0`. Both are GPL version 3 family licences; obtain qualified legal advice before any reuse. This audit records independently implementable product requirements and behavioural observations. It does not authorise copying upstream source, schema, assets, text or distinctive UI. Rendo implementation should be independently authored unless Mathyra deliberately chooses a legally reviewed compatible reuse strategy.


## 6. Gibbon acceptance scenarios inspected in this pass

The following acceptance tests were read beyond their filenames. They demonstrate tested user journeys, not proof of complete edge-case coverage:

| Test path | Workflow evidenced |
|---|---|
| `tests/acceptance/Admissions/ApplicationsManageCept.php` | Add, view/print, edit, submit, reject, accept and delete an application; acceptance confirms a success message. |
| `tests/acceptance/Finance/ManageInvoicesCept.php` | Filter/manage invoices; create ad-hoc invoice lines with due date and fee category; edit notes; issue invoice; delete a draft/test invoice. |
| `tests/acceptance/Markbook/AddMultipleMarkbookColumnsCept.php` | Create multiple markbook columns, verify the created column and attachment persistence, then delete. |
| `tests/acceptance/Planner/PlannerEditCept.php` | Opens an existing planner entry for editing and checks page error state. |
| `tests/acceptance/Reports/ReportsGenerateBatchCept.php` | Exercises the batch report generation page for the current school year and year group. |
| `tests/acceptance/Library/LibraryLendingItemCept.php` | Create catalogue item; sign out, edit, renew and return a loan; delete item. |
| `tests/acceptance/Behaviour/BehaviourManageCept.php` | Search, add, edit and delete a behaviour record; includes add-multiple entry page. |
| `tests/acceptance/Messenger/MessengerSendCept.php` | Exercises the message preview/send workflow and cleanup. |
| `tests/acceptance/Attendance/TakeAttendanceByFormGroupCept.php` | Test file is only a short smoke/navigation scenario; it does not by itself establish comprehensive attendance validation. |

These scenarios add concrete acceptance-level evidence for admissions, finance, marks, planner, reports, library, behaviour and communications. They also show why a path inventory cannot substitute for reading test bodies: some tests cover full CRUD journeys while others only verify a page loads.


## 7. Additional Frappe API, workflow, permission and test findings

### Additional source files inspected

| Path | Findings | Rendo design consequence |
|---|---|---|
| `education/hooks.py` | App permission hook; record-level `permission_query_conditions` and `has_permission` for Student Applicant and Admission Interview; document events and scheduler configuration. | Enforce tenant context in request, query, record and background-job paths; jobs need actor/audit context. |
| `education/education/api.py` | APIs cover enrolment, attendance, batch rosters, guardians, fee schedules, assessment rosters/results/submission, student invoices, leave and student portal data. | Use versioned domain APIs; every mutation requires tenant, actor and record authorisation plus idempotency. |
| `education/education/doctype/student_admission/student_admission.py` | Admission configuration requires programmes before applications can be enabled. | Setup wizard must validate configuration before publishing a register. |
| `education/education/doctype/student_applicant/student_applicant.py` | Applicant lifecycle includes draft, submit, review, waitlist, offer, accept/decline, withdraw, reopen, reject, document verification and enrolment. Validates dates, term, email, duplicates, register state, capacity, answers, documents, eligibility and interview requirements; includes record-level permissions. | Implement a guarded state machine, capacity checks, eligibility overrides with reasons, document checklist and applicant ownership checks. |
| `education/education/doctype/assessment_result/assessment_result.py` | Checks student/batch membership, submitted assessment plan, score bounds, duplicates and grade-book state. | Enforce roster membership and score limits on the server; add unique database constraints. |
| `education/education/doctype/grade_book/grade_book.py` | Validates academic period, enrolment, batch, uniqueness and grading scale; computes assignment/attendance components, applies overrides and generates final grades. | Version grading rules, preserve override reasons and publish immutable grade snapshots. |
| `education/education/doctype/student_leave_application/student_leave_application.py` | Validates duplicate leave, holiday list and date range; submission/cancellation updates attendance. | Reconcile approved leave with attendance atomically and retain audit history. |
| `education/education/doctype/room_booking/room_booking.py` | Validates time ordering, room capacity and overlapping bookings. | Enforce capacity and collision rules transactionally, not only in UI. |
| `education/education/doctype/fee_structure/fee_structure.py` | Validates discount bounds and component defaults; generates term-wise schedules and validates due dates. | Support bounded discounts, term allocations and preview before charge generation. |

### Frappe tests inspected

Additional test modules opened: `assessment_result/test_assessment_result.py` (grade mapping, GPA, credit earning and failing-grade outcomes); `building/test_building.py` (campus inheritance, per-campus uniqueness, disabled-building restrictions, hostel/academic building separation, default buildings, search scoping and floor constraints); `assessment_result_tool/test_assessment_result_tool.py`, `assessment_type/test_assessment_type.py`, `assignment_type/test_assignment_type.py`, `campus/test_campus.py`, `ceremony/test_ceremony.py`, `ceremony_document/test_ceremony_document.py`, `ceremony_document_type/test_ceremony_document_type.py` and `ceremony_registration/test_ceremony_registration.py` (opened; no locally declared test methods/assertions in their retrieved bodies). The first ten modules from the earlier pass were also opened. **20 of 80** DocType test files have now been opened; 60 remain. Empty local test bodies may inherit shared tests or rely on fixtures and must not be interpreted as proof of no coverage.

## 8. Test-quality implications for Rendo

- Test domain invariants (date ordering, duplicate rows, score bounds, capacity and overlaps), not just page rendering.
- Add negative and cross-tenant tests for every server mutation.
- Add race/concurrency tests for capacity, bookings, fee generation and promotion.
- Test state-transition permissions and prohibited transitions.
- Assert grade calculation outputs and reproducibility when weights or overrides change.
- Assert rollback, atomicity and retry behaviour for leave, promotion and fee generation.

## 9. Additional Gibbon acceptance tests inspected

| Test path | Workflow evidence | Product implications |
|---|---|---|
| `tests/acceptance/Calendar/CalendarEventManageCept.php` | Search events; create and edit event; notify staff; delete. | Events need audience targeting, notification preview/delivery status and audit history. |
| `tests/acceptance/Staff/ApproveStaffAbsencesCept.php` | Opens approval queue, selects Approved status, submits and deletes test record. | Staff absence is an approval workflow with actor and decision history, not just a calendar entry. |
| `tests/acceptance/Timetable Admin/CourseEnrolmentByClassCept.php` | Opens class enrolment, edits member list, saves, edits an individual row and deletes enrolment. | Enrolment changes need roster validation, effective dates, capacity checks and change history. |
| `tests/acceptance/Attendance/TakeAttendanceByClassCept.php` and `SetFutureAbsenceCept.php` | These two files are short navigation/smoke checks, not deep behavioural tests. | Rendo must write its own validation and state-transition tests rather than infer coverage from these test names. |

This brings the Gibbon acceptance examples inspected in this audit log to 13 files (the eight substantive examples plus the attendance smoke test previously logged, and these five; some are smoke-only). The 486 tracked test-area file count remains the total inventory, not the number read.

## 10. Audit discipline and next tranche

The current review is still selective. For each remaining source/test batch, record the exact upstream path, actual rules, and implications. Avoid counting test files as tested behaviours unless their bodies contain meaningful assertions or end-to-end actions. Do not treat framework-inherited behaviour as application-owned functionality. The next tranche should prioritise the remaining Frappe tests and source modules, then Gibbon module acceptance tests and permission/integration handlers.

## 11. Frappe Education: enrolment, capacity, admission scheduling and learning utility review

| Source path | Behaviours confirmed | Rendo implications |
|---|---|---|
| `education/education/doctype/course_enrollment/course_enrollment.py` | Enrollment validates admission register, duplicate enrollment and batch; can create/retry fee plan and invoices after enrollment; validates batch capacity and disabled batch; supports subject registration and billing state/notifications. | Keep academic enrollment and billing as linked but separate workflows; enrollment should not silently fail because an external billing action is delayed. Track billing status and retry independently. |
| `education/education/doctype/student_batch_name/student_batch_name.py` | Validates start/end dates and nonnegative maximum strength; computes current enrollment and occupancy; enforces batch capacity. | Capacity must be checked inside the enrollment transaction to avoid two concurrent admissions taking the final seat. |
| `education/education/doctype/admission_register/admission_register.py` | Validates term/template, course/program and fee requirements, age and admission capacity; has explicit publish/unpublish/start/close/reopen transitions; scheduled status changes close expired registers and start due registers. | Admission registers need scheduled state transitions, explicit allowed transition graph, capacity and eligibility settings, and audit records for automatic changes. |
| `education/education/utils.py` | Shared overlap validator; duplicate-student checks; course enrolment and progress helpers; guards against enrolling in a course without permission; overlap semantics allow back-to-back time slots. | Centralise collision rules and document whether adjacent periods are allowed. Avoid duplicating subtly different overlap logic across timetable, room and staff scheduling. |

### Additional Frappe test files

- `course/test_course.py`: verifies topic retrieval ordering/list results.
- `course_activity/test_course_activity.py`, `course_enrollment/test_course_enrollment.py`, `course_topic/test_course_topic.py`, `education_settings/test_education_settings.py`: opened; no local test methods/assertions in retrieved bodies.
- Total Frappe DocType test files opened is now **25 of 80**. The remaining 55 have not yet been reviewed. Inherited base tests and fixture-driven behaviour remain to be traced.

## 12. Frappe Education: fee accounting tests and infrastructure test coverage

Additional test files opened:

- `facility/test_facility.py`, `faculty/test_faculty.py`, `fee_plan/test_fee_plan.py`: no locally declared test methods/assertions in the retrieved bodies.
- `fee_category/test_fee_category.py`: verifies creation of ERPNext Item records, fee component item-group defaults, company income-account/cost-centre defaults and duplicate fee-component validation.
- `fee_schedule/test_fee_schedule.py`: exercises fee schedule submission and total calculation; verifies Sales Invoice vs Sales Order creation paths, status transitions and custom component accounting defaults.

This raises the number of Frappe DocType test files opened to **30 of 80**. The next tests should cover remaining fee, student, timetable, hostel, admissions and report paths, with attention to whether tests exercise inherited ERPNext functionality or Education-owned code.

## 13. Further Gibbon acceptance scenarios inspected

| Test path | Workflow evidence | Rendo implications |
|---|---|---|
| `tests/acceptance/Students/ManageMedicalFormsCept.php` | Search, create/edit medical form and condition, persist attachment, clear/update attachment. | Medical records require strict access policy, attachment lifecycle, audit and explicit deletion/retention controls. |
| `tests/acceptance/Students/ManageFirstAidRecordsCept.php` | Create, edit and delete a first-aid record. | First-aid entries should capture event time, recorder, incident details and restricted visibility. |
| `tests/acceptance/Staff/ManageStaffAbsencesCept.php` | Edit absence comment, switch all-day vs timed absence, set start/end times, save and delete. | Absence model must support partial-day intervals, not only whole-day flags. |
| `tests/acceptance/Staff/CoveragePlannerActionsCept.php` | Exercises coverage planner form actions and restoration of previous form values. | Cover assignment needs explicit replacement teacher, affected class/period and change history. |
| `tests/acceptance/Attendance/ReportConsecutiveAbsencesCept.php` | Short navigation/smoke check for consecutive-absence report. | Rendo needs substantive tests for report calculations and date-window boundaries. |

Gibbon acceptance examples opened in this log now include 18 files across admissions, finance, markbook, planner, reports, library, behaviour, messaging, calendar, staff absence/coverage, student medical/first-aid and attendance. Several are deliberately identified as smoke-only rather than overstated as behavioural coverage.

## 14. Frappe Education: fee structure, grade-book and facilities tests

Additional test files opened:

- `fee_structure/test_fee_structure.py`: asserts submitted fee structures and expected totals both with and without discounts (including a discounted total). This confirms discounts affect calculated totals, not just display.
- `fee_term/test_fee_term.py` and `fees/test_fees.py`: opened; no local test methods/assertions in retrieved bodies.
- `floor/test_floor.py`: checks free-text floor matching, rejects rooms assigned to a floor outside their building, and prevents floor-level changes that conflict with existing rooms.
- `grade_book/test_grade_book.py`: verifies weighted/computed overall percentage and grade-scale mapping; an override changes the resulting letter grade.

Frappe DocType tests opened: **35 of 80**. The 45 remaining files still require review. These tests expose important invariants for Rendo: discounts must change the charge total correctly, physical-room hierarchy must remain valid, and grade overrides must recompute consistently against the selected grading scale.

## 15. Frappe Education: grading templates and hostel allocation test findings

Additional test files opened:

- `grade_template/test_grade_template.py`: rejects assignment component weights that do not total 100 and accepts a valid weight template.
- `grading_scale/test_grading_scale.py`, `guardian/test_guardian.py` and `hostel/test_hostel.py`: opened; no local test methods/assertions in retrieved bodies.
- `hostel_allocation/test_hostel_allocation.py`: extensive tests for bed generation/capacity, gender restrictions, double-booking prevention for beds and students, academic-year/term date bounds, annual vs term billing, early and late checkout, next-stay sequencing, invoice reversal on cancellation, billing-job error capture, maintenance blocks, cross-hostel/campus restrictions and occupancy reporting.

The hostel tests are particularly valuable: they establish that an allocation is not just a bed/student link. It is a time-bounded stay, with concurrency, billing, maintenance, cancellation, campus access and occupancy semantics. Rendo should build this as a proper lifecycle with database-level collision protection and auditable financial reversal.

Frappe DocType tests opened: **40 of 80**. The remaining 40 have not yet been reviewed.

## 16. Frappe Education: hostel child records, payment record and programme tests

Additional test files opened:

- `hostel_bed/test_hostel_bed.py`, `hostel_room/test_hostel_room.py`, `intake_year/test_intake_year.py` and `payment_record/test_payment_record.py`: no local test methods/assertions in the retrieved bodies.
- `program/test_program.py`: verifies course-list retrieval for a programme and expected course ordering/content.

Frappe DocType tests opened: **45 of 80**. This count records files opened, not 45 modules with substantive local assertions; several are small inherited/base test shells. The next tranche should cover the remaining programme, room, scheduling, student, promotion and attendance tests.

## 17. Frappe Education: programme-level and quiz test inventory

Additional test files opened: `program_level/test_program_level.py`, `question/test_question.py`, `quiz/test_quiz.py`, `quiz_activity/test_quiz_activity.py` and `quiz_result/test_quiz_result.py`. Each retrieved body is a short scaffold with no locally declared test methods/assertions. This is recorded as inspected, not as proof of absent runtime validation or inherited test coverage.

Frappe DocType test files opened: **50 of 80**. Thirty remain. The remaining set should be reviewed in path order and then supplemented with fixture, report and integration tests outside the DocType test naming pattern.

## 18. Frappe Education: room and room-booking test findings

Additional test files opened:

- `room/test_room.py`: prevents duplicate facility assignment and excludes disabled rooms from selection.
- `room_booking/test_room_booking.py`: rejects overlapping bookings (including bookings that start at the same time as existing uses), rejects bookings exceeding room capacity or with invalid time order, prevents bookings in disabled rooms, and confirms cancelling a booking frees the slot.
- `school_house/test_school_house.py`, `skill/test_skill.py` and `skill_level/test_skill_level.py`: opened; no local test methods/assertions in retrieved bodies.

Frappe DocType test files opened: **55 of 80**. Room booking tests demonstrate that overlap validation must include all types of room use, not only same-kind bookings, and cancellation must release capacity for later reservations.

## 19. Frappe Education: student identity and admission test findings

Additional test files opened:

- `skill_type/test_skill_type.py`: no locally declared test methods/assertions.
- `student/test_student.py`: verifies student creation provisions a linked User and an ERPNext Customer, including the expected Student customer group.
- `student_admission/test_student_admission.py`, `student_applicant/test_student_applicant.py` and `student_attendance/test_student_attendance.py`: opened; no local test methods/assertions in retrieved bodies.

Frappe DocType test files opened: **60 of 80**. The student test highlights a key dependency decision: Frappe Education couples student identity and ERPNext customer creation. Rendo should deliberately separate learner profile, login account and payer/customer record so schools can use student records without being forced into a financial customer model.

## 20. Frappe Education: leave and attendance test findings

Additional test files opened:

- `student_attendance_tool/test_student_attendance_tool.py`, `student_batch_name/test_student_batch_name.py`, `student_category/test_student_category.py` and `student_language/test_student_language.py`: no locally declared test methods/assertions in retrieved bodies.
- `student_leave_application/test_student_leave_application.py`: tests attendance record creation from leave, updates when leave changes, cancellation behaviour, holiday handling and invalid leave validation.

Frappe DocType test files opened: **65 of 80**. The leave tests confirm that approved leave is operationally coupled to attendance records. Rendo should represent leave as a source event with a traceable attendance effect, and reversing/cancelling leave should reconcile the affected attendance without erasing the original history.

## 21. Frappe Education: student promotion and subject registration test inventory

Additional test files opened:

- `student_log/test_student_log.py`, `student_promotion/test_student_promotion.py`, `student_report_generation_tool/test_student_report_generation_tool.py` and `subject/test_subject.py`: no locally declared test methods/assertions in retrieved bodies.
- `subject_registration/test_subject_registration.py`: tests credit vs credit-hour precedence, regular/non-credit-based unit-load behaviour, minimum/maximum credit validation and total-credit calculation.

Frappe DocType test files opened: **70 of 80**. Subject registration rules show that academic load constraints vary by programme/registration mode; Rendo should configure credit/unit semantics rather than hard-code one universal subject-count rule.

## 22. Frappe Education: timetable collision and topic content tests

Additional test files opened:

- `subject_schedule/test_subject_schedule.py`: rejects student-batch, faculty and room conflicts; accepts a no-conflict schedule; checks schedule-date updates and rejects schedules outside the batch's active dates.
- `subject_scheduling_tool/test_subject_scheduling_tool.py` and `topic_content/test_topic_content.py`: no local test methods/assertions in retrieved bodies.
- `topic/test_topic.py`: verifies topic content retrieval and Article content identity/type.

The recursive tree contains **74** DocType-specific Python test files, rather than 80. All 74 have now been opened in the sequential batches; six additional Python test files outside the DocType folder still need review. This corrects the earlier shorthand count of 80 as the DocType test count: 80 was the broader Python test-file total.

## 23. Frappe Education: test helper and fixture review

The complete filename pattern inventory resolves to 80 test-named files: 75 Python files (74 DocType test modules plus `education/education/test_utils.py`) and five JSON fixture files. The five fixtures were opened:

- `course/test_records.json`: three test courses and abbreviations.
- `fee_category/test_records.json`: admission, tuition and transportation fee categories.
- `grading_scale/test_records.json`: a test scale with A/B/C percentage intervals.
- `room/test_records.json`: three rooms with room numbers and seating capacity.
- `student_batch_name/test_records.json`: two test batches.

`education/education/test_utils.py` was also opened; it is a shared test utility file and contains no locally declared `test_*` methods or assertion statements. Thus all 74 DocType test files, the one shared Python test utility and all five JSON test fixtures in the 80-file test-named inventory have now been opened. This does not mean every fixture consumer or framework-level test has been traced.

## 24. Gibbon: additional attendance, behaviour, calendar, staff and library handlers

| Source path | Confirmed implementation details | Rendo implications |
|---|---|---|
| `modules/Attendance/attendance_take_byFormGroupProcess.php` | Checks action permission; checks date is not future and school is open; creates form-group register metadata with taker and timestamp; updates per-person attendance through a gateway and tracks partial failures. | Store register header and learner rows separately; preserve register taker/time; make partial failures explicit and retryable without duplicating attendance. |
| `modules/Behaviour/behaviour_manage_addProcess.php` | Checks action permission; validates required person/date/type/descriptor fields; recalculates alerts and can notify tutors/educational assistants based on settings; links planner entry where applicable. | Behaviour records should support configurable required fields, alert recalculation and scoped notifications with delivery audit. |
| `modules/Calendar/calendar_event_addProcess.php` | Checks action permission; accepts event status and start/end dates; validates required name and date fields; records created/modified timestamps. | Calendar events need state, date-range validation, audit timestamps and participant/notification policies. |
| `modules/Staff/absences_approval_actionProcess.php` | Checks action permission; requires a pending-approval absence; records decision status and approval timestamp; approved status triggers further handling. | Absence approval transitions must be guarded and preserve who approved and when. |
| `modules/Library/library_lending_item_signoutProcess.php` | Checks action permission and requires item currently Available; writes an item event with borrower/status/responsible person/timestamp/expected return; can notify parents and records sent/failed email outcomes. | Library circulation must use availability state transitions and append-only loan events; notifications need recipient-level outcomes. |

These handlers provide implementation-level evidence for register headers, configurable behaviour notifications, event status, absence approval gates and library item availability/notification flows.


## 25. Gibbon: finance invoicing and online payment workflows

Additional pinned-source files reviewed:

- `modules/Finance/invoices_manage_addProcess.php`: supports scheduled and ad-hoc invoice creation; validates a selected invoicee, schedule/due date and fee rows; distinguishes standard fees from custom fees; handles family vs company invoice responsibility and company-paid fee-category subsets; attempts to add fees to an existing pending invoice or create invoices and tracks student, invoice and invoice-fee failures separately. The handler processes multiple invoicees and can encounter partial failure, so Rendo should model a batch run and per-invoice outcomes rather than pretending a bulk operation is atomic when it is not.
- `modules/Finance/invoices_payOnlineProcess.php`: uses a payment-service abstraction; validates an invoice ID plus secret key and permits payment only for issued or partially-paid invoices; calculates the remaining balance; checks online payment enablement and a configured threshold; requests payment from the provider; on callback confirms provider result and links the payment record to the invoice; then attempts receipt email delivery. The code demonstrates a provider boundary and a separate payment confirmation step, but Rendo must implement stronger idempotent callback handling, explicit partial-payment accounting, provider reconciliation and auditable payment events. This review does not establish that Gibbon itself provides a full modern payment ledger or all required safeguards.
- `modules/Finance/invoices_manage_add.php`: describes fees being added to existing invoices or used to create new invoices according to billing schedule and related settings; bulk status updates have documented limitations around receipts, transaction IDs and partial payments. Rendo should avoid a one-click “mark paid” pathway that bypasses payment evidence.

Rendo design decisions:
1. Keep invoice, invoice line, payer responsibility, payment attempt, provider transaction, allocation, refund/reversal and receipt as distinct concepts.
2. Permit one learner's charges to be split between family and a sponsoring company by fee category, with an explicit effective-dated payer allocation.
3. Treat provider callbacks as untrusted/replayable input: verify signatures, persist provider event IDs, enforce unique idempotency keys, and reconcile status before allocating funds.
4. Never hold school funds in a Rendo-controlled wallet; connect licensed payment providers and keep Rendo's role to workflow, records, reconciliation and audit, subject to local legal review.
5. Model bulk invoice creation as a durable job with per-recipient success/failure, retry controls and a final summary.

## 26. Gibbon: asynchronous report generation and admissions acceptance

Additional pinned-source files reviewed:

- `modules/Reports/src/GenerateReportProcess.php`: report generation is a background process. It loads a report and archive/template, builds reports for each context, renders batch PDFs and individual student PDFs, and upserts archive entries with school-year, year-group, form-group, student, status and file-path metadata. It can notify the initiating user with completion and elapsed-time information. Rendo should make report generation asynchronous, track job state/progress/failure per context, store generated artifacts with tenant-scoped access, and notify users only after durable archive writes.
- `modules/Reports/src/SendReportsProcess.php`: inspected as the report distribution background-process implementation. The reviewed section builds per-student report email content and download/view links, sends to student recipients, and increments sent/failed counters. Rendo should capture recipient-level delivery outcomes and use expiring, scoped download tokens rather than treating email delivery as proof that a report was accessed.
- `src/Forms/Builder/Process/ApplicationAccept.php`: records the initial application status, changes it to Accepted, timestamps the status, and emits scoped admissions notifications. If SEN or medical details exist, it emits a separate notification for the relevant support workflow. Its rollback restores the prior status and clears the status timestamp. The notification text explicitly distinguishes successful automatic enrolment from cases that still require manual enrolment. Rendo should separate application acceptance from confirmed student enrolment and make downstream enrolment failure visible and retryable.
- `src/Forms/Builder/Process/CreateStudent.php`: generates a username/password, applies status/default/custom-field handling, inserts the student user, writes a status log, transfers uploaded personal documents, recalculates alerts and records the created person ID in form state. Its rollback deletes the created user and restores document ownership to the originating application/submission. Rendo should use an explicit transactional workflow or compensating actions for account creation and document transfer, retain a durable lifecycle history, and avoid silently orphaning uploaded documents when a later step fails.
- `modules/Timetable Admin/tt_addProcess.php`: validates required timetable name/short labels and school year, checks for a duplicate name within that year, then inserts a timetable definition with active state and year-group applicability. Rendo should enforce uniqueness in the database as well as the service layer and scope timetable definitions to the academic year and applicable cohorts.

These findings extend the Gibbon review into finance, provider-mediated payments, background report jobs, admissions side effects and timetable setup. They are source-level observations from the pinned Gibbon v31 tree, not a claim that every related workflow or test has been audited.

## 27. Verification checkpoint

**Historical checkpoint (31 December 2026):** the note below records the state of an earlier PR/CI snapshot only. Its branch, pull-request number, commit SHA and queued CI status are historical and must not be used as current repository state. New work starts from the latest `main` and is delivered in the founder's phase-specific PRs. Check the live PR and workflow run before making any current validation claim.


## 28. Gibbon: student enrolment, communications and markbook entry

Additional pinned-source files reviewed:

- `src/Forms/Builder/Process/ApplicationCheck.php`: validates configured school-year, year-group and form-group references against their respective gateways before subsequent admission processes use them; resolves names/status into form results and records student/parent notification preferences. Rendo should validate all foreign references server-side at the workflow boundary and persist notification consent/preferences as explicit structured fields.
- `src/Forms/Builder/Process/EnrolStudent.php`: creates a student enrolment for a school year, year group and form group, then optionally auto-enrols the student into course classes mapped to that form group. It records the enrolment result and attempts compensating rollback of automatic course enrolments and the student enrolment. Rendo should distinguish annual school enrolment from subject/class registration and make auto-enrol results independently visible, retryable and auditable.
- `modules/Messenger/messenger_sendProcess.php`: verifies send permission and message existence; blocks already-sent messages; validates subject/body and channel-specific sender/receipt fields; permits the operator to deselect recipients; rejects an empty recipient set; removes receipt-link tokens when read receipts are disabled; marks the message Sending and starts a background send process. Rendo should freeze an explicit recipient snapshot at dispatch, retain per-recipient/channel delivery status, prevent duplicate dispatch, and make cancellation/retry semantics explicit.
- `modules/Markbook/markbook_edit_dataProcess.php`: checks action access and verifies that the selected markbook column is allowed for the selected class through a dedicated access gate; loads the column and class together; processes each learner's attainment, effort, comments and modified-assessment eligibility according to feature flags and configured grading scales; tracks partial failures and attachments; records the last editor. Rendo should enforce class/assessment membership on the server, use versioned mark-entry batches, preserve who changed each value and when, and validate all grade-scale values against the assessment's configured scale rather than trusting client-posted fields.

The Markbook handler is lengthy and includes additional calculation/alert/attachment branches beyond the excerpt inspected here; this note records the verified areas, not an exhaustive line-by-line analysis of the entire handler.



## 29. Gibbon: role permissions, enrolment integrity and class setup

Additional pinned-source files reviewed:

- `modules/User Admin/permission_manage.php`: permission administration is organized around active modules, actions and roles. The interface filters by module and/or role, displays action descriptions, and disables role/action combinations that the role category is not permitted to receive. A large permission matrix can exceed the PHP input-variable limit. Rendo should use stable permission keys and role-capability grants, enforce immutable platform guardrails, support bulk edits with explicit change summaries, and paginate/filter permission administration rather than relying on a giant form.
- `modules/Admissions/studentEnrolment_manage_addProcess.php`: validates an active/expected person, prevents a duplicate enrolment for the same school year, validates custom required fields, checks roll-order uniqueness within a form group, inserts the year/form-group enrolment and handles custom-field uploads. Optional automatic course enrolment runs after the core enrolment insert and may fail separately. Rendo should enforce duplicate and roll-order constraints in the database, use a transaction for the core enrolment and file metadata, and surface course-enrolment failures as a retryable secondary job.
- `modules/Timetable Admin/course_manage_class_addProcess.php`: validates required course/year/class labels, checks class-name and short-name uniqueness within a course, validates custom required fields, stores attendance/reportability and minimum/maximum enrolment settings, then handles custom-field uploads. Rendo should define explicit class capacity semantics, use database uniqueness constraints and validate that the referenced course belongs to the same tenant and academic year.
- `modules/Finance/invoices_manage_addProcess.php`: validates bulk invoicee selection, scheduled versus ad-hoc billing, due dates and fee-line data; resolves family/company payer settings and fee-category splits; searches for existing pending invoices before creating or adding to them. This reinforces the need for explicit payer allocation and a durable bulk invoice job. The full handler is longer than the reviewed excerpt, so details beyond these verified branches remain open.

