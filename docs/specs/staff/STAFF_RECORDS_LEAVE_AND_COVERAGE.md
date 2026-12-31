# Staff records, leave and coverage

**Current code:** leave request validation, balance calculation and approval transitions in `apps/web/src/modules/staff/leave.ts`; HR persistence and UI are not yet implemented.

## Scope
- Staff profile, employment status, contracts, departments, job titles, qualifications, emergency contacts and document vault.
- Staff role assignment must remain separate from employment records and use platform authorization capabilities.
- Leave types, school-calendar working-day calculation, allowance, carry-forward, pending reservations, approval limits, cancellation and return-to-work.
- Staff absence coverage and timetable substitution; prevent double-booking cover staff.
- Payroll is a separate controlled module: pay items, periods, approvals, payslips, statutory export and audit; do not infer or calculate Ugandan tax rules without maintained authoritative rules.
- Recruitment, onboarding, offboarding, asset return and access revocation checklist.

## Rules and permissions
staff.directory.read, staff.records.manage, staff.leave.request, staff.leave.approve, staff.coverage.manage, staff.payroll.read, staff.payroll.manage. Leave balances and coverage are computed transactionally. Pending requests reserve balance according to school policy. Approval is performed by an authorized person other than the requester; all decisions have immutable audit events. Staff data is private and tenant-scoped.

## Acceptance
- Working-day calculations use the school's calendar, weekends, holidays and leave-type rules.
- Overlapping leave requests and insufficient balance are rejected under concurrent submissions.
- Approvers cannot approve their own requests unless a configured emergency override is audited.
- Cover staff cannot be assigned to overlapping duties.
- Offboarding revokes access without deleting historical payroll, attendance or approval records.
