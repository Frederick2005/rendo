# Gibbon and Frappe Education: source-level product research

Last reviewed: 30 December 2026

## Purpose

This report records product and implementation patterns found in the public Gibbon and Frappe Education documentation and repositories. It informs original Rendo implementations. It is not permission to copy upstream source code, assets, database schemas, wording or branding.

Rendo remains a TypeScript/React/TanStack modular monolith with PostgreSQL, Drizzle, SQL migrations, application authorization and PostgreSQL row-level security (RLS).

## Executive findings

- Gibbon is the stronger school-workflow reference. Its student profile connects a learner to teaching staff, timetable, internal/external assessment, markbook, reports, activities, homework, individual needs, library borrowing, attendance and behaviour. Its Planner combines lesson planning, reusable units, homework, attendance and teacher/parent/student communication.
- Frappe Education is the stronger structured-ERP reference. It models education operations as explicit records (DocTypes), has generated list/form/report experiences and APIs, and integrates education records with ERPNext accounting and other business functions.
- Neither architecture should be copied for Rendo. Gibbon is a self-hosted PHP/MySQL application. Frappe is a Python/JavaScript framework with MariaDB as its default database and PostgreSQL support documented as beta. Rendo's existing TypeScript/PostgreSQL direction is appropriate for the product decisions already recorded.
- Rendo's opportunity is not raw feature count. It is tenant-safe SaaS, low-bandwidth and offline-aware workflows, faster data capture, configurable Uganda-first academic rules, strong auditability and simpler role-specific experiences.

## 1. Gibbon: implementation patterns to learn

### 1.1 Technology and extension model

The official Gibbon documentation describes a web application built with PHP, CSS and JavaScript and a MySQL database. The core repository contains the primary application; functionality is extended through separately managed modules and themes.

The module-development documentation describes modules as collections of actions. Actions can be assigned to user roles through permissions, and modules can be installed, updated and uninstalled. The starter-module convention includes a CHANGEDB.php file for versioned database changes.

Rendo translation: use bounded domain modules with explicit route, permission, application-service and migration ownership. Do not reproduce PHP page/process conventions. Every Rendo operation should call a typed application service and enforce tenant and permission context on the server.

### 1.2 Student profile as the school-wide learner hub

Gibbon's student profile is not just a contact card. Its documented profile connects the learner to:
- teachers and tutors derived from timetable allocations;
- current timetable;
- internal and external assessment;
- markbook and report cards;
- activities and homework;
- individual needs and education plans;
- library borrowing;
- attendance history; and
- behaviour records.

The profile supports different levels of visibility according to permissions. Parents and students do not automatically receive the same detail as staff.

Rendo translation: build a single learner identity and a permission-filtered profile with tabs/panels for enrolment, guardians, academic history, attendance, results, finance summary, documents and authorised welfare information. Keep each domain as the owner of its data; the profile composes read-only views rather than copying records into a second student table. Medical, welfare and safeguarding information must be separately permissioned and excluded from AI by default.

### 1.3 Planner, curriculum and reusable teaching content

Gibbon's Planner lets teachers manage lessons by date and class, see a year overview, share lessons with students/parents, attach rich content, assign and mark homework, inspect class context, take attendance and use threaded discussions. Its Units group lessons into reusable curriculum structures. Smart Blocks allow reusable activities, outcomes, resources or discussions to be scheduled across lessons.

Rendo translation: separate curriculum planning (framework, strand/topic, unit, scheme of work) from delivered lesson instances. A teacher should be able to reuse a unit, generate lesson drafts, attach resources, record coverage and link assignments. Lesson attendance should connect to the attendance domain through a controlled command, not a second unrelated attendance store.

### 1.4 Module catalogue and role permissions

Gibbon has core modules enabled by default and optional modules that can be installed separately. Administrators can enable/disable modules and customise menu categories. Module actions have role-based permissions.

Rendo translation: retain per-school module entitlements and navigation, but enforce entitlement and permission on every server action and in RLS-protected data access. A hidden menu item is not a security control. School module configuration must not let one tenant affect another.

### 1.5 Known constraints relevant to Rendo

Gibbon's FAQ states that, as of its 2024 documentation, it did not have a general-purpose API and that multi-install/multi-school hosting remained a longer-term roadmap goal. Gibbon is self-hosted rather than a SaaS product.

Rendo opportunity: ship a documented, versioned API from the beginning and design tenant isolation into the data model. Keep a future self-hosted or local-school deployment as an adapter/packaging decision rather than coupling the product to it now.

## 2. Frappe Education: implementation patterns to learn

### 2.1 Technology and framework model

Frappe Framework is a full-stack Python and JavaScript framework. Its core abstraction is the DocType: metadata describes fields and behaviour, and the framework generates database-backed list and form views, permissions and APIs. The framework includes role and user permissions, report building, file attachments, comments and realtime features. Its documentation identifies MariaDB as the default database and PostgreSQL support as beta.

Frappe Education is an application built on Frappe Framework and designed to work with ERPNext. Its education UI uses Frappe UI (Vue), not React.

Rendo translation: adopt the principle of metadata-driven configuration where it genuinely helps (custom fields, grading scales, document templates and report definitions), but keep critical business rules in typed, tested domain code. Do not create an unrestricted no-code scripting system for school data.

### 2.2 Academic model

The Education app uses records such as Academic Year, Academic Term, Program, Course, Student Group, Instructor, Course Schedule, Assessment Plan, Assessment Result and Grading Scale.

Course Schedule links a student group, instructor, course, room and time range. Its scheduling tool checks instructor, room and student-group conflicts before creating schedule records.

Rendo translation: use school-configurable academic years/terms, levels, classes/streams, subjects, teacher assignments, rooms and schedule slots. Do not copy Frappe's college-oriented Program/Course assumptions literally: Ugandan nursery, primary, lower secondary competency-based and upper secondary subject-combination structures need a flexible school-grade model.

### 2.3 Assessment and bulk marks entry

Frappe's Assessment Plan defines the scheduled assessment and its criteria. The Assessment Result Tool fetches the relevant students from the selected plan/group and allows criteria marks to be entered in a bulk grid; result records are created for students as marks are entered. Assessment Result records the resulting marks/grades.

Gibbon's Markbook and profile connections add the longer-lived view of grades, comments, rubrics and submitted work.

Rendo translation: use a roster-first, keyboard-friendly grid. Model each learner's result with explicit states: scored, absent, exempt and missing. Missing must never silently become zero. Validate maximum marks and decimal policy. Save drafts, submit a versioned snapshot, optionally moderate, approve and publish. After submission, changes require an authorised reopen/correction with reason and audit history. Parents/students see published results only.

### 2.4 Fees and accounting

Frappe Education uses Fee Structure templates and Fee records connected to student, program, academic term/year and accounting information. Fee components can be generated from a structure and then scheduled. The broader ERPNext integration supplies accounting records and financial reports.

Rendo translation: separate fee catalogue, student charges/invoices, payment intents, provider-verified transactions, allocations, receipts and reversals. Use an immutable double-entry ledger. Payment-provider settlement goes directly to the school; Rendo records, verifies, allocates and reconciles but does not hold school funds.

### 2.5 Student portal

Frappe Education documents a student portal showing timetable, current/previous grades, fee history/payment, attendance and profile data. Its documentation notes that the portal is student-login based; this is not a complete family/guardian portal.

Rendo translation: provide distinct parent and student experiences. Parent access must be scoped to verified guardian-child links, support multiple children and expose only school-published/authorised information.

### 2.6 API and automation patterns

Frappe exposes DocTypes through REST resource endpoints and whitelisted methods through RPC. It also provides background jobs and role-based access. This lowers the effort to create integrations, but it also means Rendo must be deliberate about which operations become public APIs.

Rendo translation: define versioned API contracts around use cases, not direct unrestricted CRUD over every table. Every API action must derive tenant identity from a verified session, re-check permission and module entitlement, validate input, execute transactionally, audit consequential changes and remain idempotent where retried.

## 3. Comparative conclusions

| Capability | Gibbon pattern | Frappe pattern | Rendo direction |
|---|---|---|---|
| Learner record | Connected student profile | Student master and linked records | Unified, permission-filtered learner profile |
| Teaching | Planner, units, Smart Blocks, homework | Courses, topics, schedules | Reusable curriculum + delivered lesson workflows |
| Marks | Markbook, rubrics, report connections | Assessment Plan + bulk Result Tool | Roster-first grid, explicit states, versioned approvals |
| Timetable | Student/teacher timetable connections | Course Schedule + conflict-aware scheduling | School-configurable scheduler with conflict checks |
| Fees | School finance workflows | Fee Structure + ERPNext accounting | Immutable ledger and provider reconciliation |
| Modules | Core/optional modules and role permissions | Apps/DocTypes and framework permissions | Per-school entitlements + server enforcement + RLS |
| API | No general-purpose API documented in FAQ (2024) | Generated REST/RPC APIs | Versioned, permission-aware use-case APIs |
| Multi-school | Multi-install is a longer-term goal | Multiple sites/deployments are common; app tenancy is not a turnkey substitute for Rendo's model | Native tenant isolation in shared SaaS |
| Parent access | Parent dashboard and child-linked views | Documented student portal | Separate verified parent and student portals |
| Extensibility | PHP module/theme system | Metadata-driven framework and apps | Typed modules, explicit contracts and safe configuration |

## 4. First implementation selected: assessment marks entry

The first feature slice is the domain foundation for marks entry because it is a high-value workflow documented in both products and already has a Rendo assessment UI preview.

### Acceptance criteria

1. A configured assessment has a positive maximum score and a roster of authoritative learner IDs.
2. Each roster member has exactly one entry.
3. A mark is either a numeric score or an explicit status: absent, exempt or missing.
4. Scores must be finite, non-negative and no greater than the assessment maximum.
5. Decimal marks are rejected unless the assessment allows them.
6. Missing, duplicate, unknown and omitted learners are reported; missing marks block submission.
7. Summary averages use scored entries only; absent/exempt/missing are never silently converted to zero.
8. The workflow supports draft → submitted → moderation (if required) → approved → published, with return-for-correction to draft.
9. Published assessments cannot be changed through the normal transition path.
10. This first slice is pure domain logic only. It does not claim persistence, authentication, tenant enforcement or database security. Those are Stage 2/3 work.

## 5. Source references

### Gibbon
- About and technology: https://gibbonedu.org/about/
- Source repository: https://github.com/GibbonEdu/core
- System requirements: https://docs.gibbonedu.org/reference/system-requirements
- Student profile: https://docs.gibbonedu.org/tutorials/using-gibbon/general/student-profile
- Student profiles: https://docs.gibbonedu.org/guides/modules/students/student-profiles
- Lesson Planner: https://docs.gibbonedu.org/guides/modules/planner/lesson-planner
- Units and Smart Blocks: https://docs.gibbonedu.org/guides/modules/planner/units/units
- Module management: https://docs.gibbonedu.org/guides/administration/modules
- Module development: https://docs.gibbonedu.org/explanation/development/module-development
- FAQ/API and multi-install notes: https://docs.gibbonedu.org/get-started/faq

### Frappe
- Education introduction: https://docs.frappe.io/education/introduction
- Education repository: https://github.com/frappe/education
- Frappe Framework introduction: https://docs.frappe.io/framework/user/en/introduction
- DocTypes: https://docs.frappe.io/framework/user/en/basics/doctypes
- Users and permissions: https://docs.frappe.io/framework/user/en/basics/users-and-permissions
- REST API: https://docs.frappe.io/framework/user/en/api/rest
- Assessment: https://docs.frappe.io/education/assessment-introduction
- Assessment Plan: https://docs.frappe.io/education/assessment_plan
- Assessment Result Tool: https://docs.frappe.io/education/assessment_result_tool
- Fee Structure: https://docs.frappe.io/education/fee-structure
- Course Schedule: https://docs.frappe.io/education/course-schedule
- Student portal: https://docs.frappe.io/education/student-portal

## 6. Licence and reuse boundary

The reviewed Gibbon core repository declares GPL-3.0 and Frappe Education declares AGPL-3.0. These licences have different obligations, including copyleft/network-use implications. Rendo is independently implementing product behaviours and is not copying their code. Any future code, dependency, template, icon, screenshot or asset reuse requires a separate provenance and licence review of the exact version and all transitive dependencies.
