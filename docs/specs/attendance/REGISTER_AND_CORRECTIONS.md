# Attendance register and corrections

**Current code:** pure register validation, summaries and state transitions in `apps/web/src/modules/attendance/register.ts`; not yet persisted or connected to authentication.

## Functional scope
- Daily class register and lesson-specific register; each session is unique by school, class, date and optional timetable lesson.
- Roster is resolved from the effective academic enrolment, not a hard-coded or client-supplied arbitrary student list.
- Marks: present, absent, late and excused. Late requires a local-time arrival value. Excused is excluded from the attendance-rate denominator; present and late count as attending.
- One mark per learner/session. A submission must account for every learner in the authoritative roster. Never convert missing to absent or zero.
- Draft → submitted → approved/returned → locked. Corrections after submission require a reason, actor, previous value, requested value, reviewer and timestamps. Locked sessions require an exceptional privileged reopen workflow with full audit.
- Offline-capable teacher capture: local pending queue with stable client idempotency key; server validates session and roster at sync; conflict resolution must never silently overwrite an approved mark.
- Reports: daily, lesson, class, student, term and chronic-absence reports; configurable attendance thresholds and parent notification rules.

## Database and service requirements
Create school-scoped tables for attendance_sessions, attendance_entries, attendance_correction_requests and append-only attendance_events. Enforce unique session identity and unique (session_id, student_id). Store the roster/enrolment reference used at session creation so later transfers do not rewrite historical attendance. RLS on every table; all writes through permission-checked server operations. Submission and approval must be transactional and idempotent.

## Permissions
attendance.register.read, attendance.register.mark, attendance.register.submit, attendance.register.approve, attendance.correction.request, attendance.correction.approve, attendance.session.reopen, attendance.reports.read.

## Acceptance
- Concurrent duplicate marks are rejected; offline retries are idempotent.
- A teacher cannot mark learners outside assigned classes/lessons.
- No cross-school reads/writes; client cannot choose school_id.
- Corrections retain original marks and immutable decision history.
- Daily and lesson registers are distinguishable and reports do not double-count a learner's day.
- No attendance percentage is shown when denominator is zero.
