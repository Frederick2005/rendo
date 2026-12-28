# Modules and roadmap

Deliver a small, reliable core before adding breadth. Each module has its own permissions and domain boundary while sharing identity, tenant, audit and platform services.

## Phase 1 — school operations MVP
1. Identity, schools, memberships, roles, permissions, audit and settings.
2. Academic years, terms, classes, streams and subjects.
3. Admissions, student profiles, guardians/contacts and enrollment history.
4. Staff directory and school assignments.
5. Attendance and reasoned corrections.
6. Assessments, marks entry, validation, approval and report cards.
7. Fee items, charges, invoices, verified payments, allocations, receipts, balances.
8. Reports, exports, onboarding and data migration.

## Later
Phase 2: timetable/lesson planning, parent communication, notifications, AI-assisted document extraction and stronger offline workflows.
Phase 3: payroll/HR, inventory/procurement, library, transport, boarding, advanced accounting, multi-campus.
Phase 4: country configuration, currencies/languages/calendars, local integrations and enterprise/group-school capabilities.

## Module contract
Document owned tables, tenant ownership, use cases, permissions, emitted/consumed events, audit events, retention/export, integrations and tests. Avoid UI code reaching into another module's internal tables.

## Finance
Separate fee configuration, student charges/invoices, payment intent, provider confirmation, allocation, receipt, reversal/refund and settlement reconciliation. Pending is not paid. Browser redirect or screenshot is not proof. Verify signed provider callbacks/server status. Provider settles to school's account; Mathyra never holds funds.

## Approvals
Consider second-person approval for marks/report publication, late attendance corrections, fee waivers, financial reversals, sensitive student corrections and role changes. Record approver, reason, time and affected record.
