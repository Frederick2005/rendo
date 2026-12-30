# Student information — implementation specification

**Status:** domain foundation in progress. This document is an implementation contract, not a claim of production readiness.

## Outcomes
- Maintain one canonical learner identity per school, separate from guardian/payer identities.
- Support applicant-to-admitted-to-enrolled progression and later withdrawal, graduation and archival.
- Preserve historical enrolment and class-placement records when a learner changes class or school year.
- Capture guardian relationships and separate academic and finance communication preferences.
- Support low-connectivity/mobile data capture and bulk import with validation and human review.

## Core entities
- `Student`: school-scoped identity, admission number, names, date of birth, sex, lifecycle status, timestamps.
- `Guardian`: person identity and contact channels; must not be conflated with a payer account.
- `StudentGuardian`: student/guardian relationship, primary-contact flag, academic-update consent, finance-update consent, effective dates.
- `StudentEnrolment`: student, academic year, class/stream, roll number, status and effective dates. Do not overwrite previous years.
- `StudentDocument`: school-scoped private file reference, document type, verification state, reviewer and audit history.
- `StudentStatusEvent`: append-only transition history with actor, reason and timestamp.

## Invariants
- Admission number is unique within a school (database constraint required; never rely on client validation).
- A learner can have multiple guardians, but each guardian is linked once per learner and at most one is primary at a time.
- Guardian academic and finance notifications are independently configurable.
- Date of birth cannot be in the future; admission cannot predate birth; leaving cannot predate admission.
- Admitted/enrolled learners require an admission date. Withdrawn/graduated learners require a leaving date.
- Student status transitions must be checked server-side and audited. The UI must not be the authority.
- Student and guardian identity records are distinct from finance payer/customer records.
- Every query and mutation is scoped to trusted server-resolved school context and a capability check.

## Lifecycle
- Applicant → Admitted → Enrolled → Withdrawn or Graduated → Archived.
- Applicant may be archived; admitted may be withdrawn or archived; withdrawn may be re-enrolled after an explicit review; graduated may only be archived.
- Do not delete historical enrolment, assessment or attendance records when changing status.

## Initial capability keys
- `students.read`
- `students.create`
- `students.update`
- `students.status.transition`
- `students.guardians.manage`
- `students.documents.read`
- `students.documents.verify`
- `students.export`

## UI workflow
1. Search/filter learners by admission number, name, class, status and academic year.
2. Create a learner with required identity fields; show inline field-level validation.
3. Add guardian relationships and independent communication preferences.
4. Allocate class/stream through a dated enrolment record, not by overwriting student identity.
5. Display a timeline for status changes, enrolments, documents and corrections.
6. Allow authorised staff to request/approve corrections; preserve old and new values in audit history.
7. Bulk import must preview row-level errors and require confirmation before commit; no silent partial import.

## API/service contract
- `createStudent(input, guardianLinks, context)`
- `updateStudent(studentId, patch, context)`
- `transitionStudentStatus(studentId, nextStatus, reason, context)`
- `linkGuardian(studentId, guardianId, relationship, preferences, context)`
- `createStudentEnrolment(studentId, academicYearId, classId, effectiveDates, context)`
- `searchStudents(filters, context)`

All commands validate trusted tenant membership and capability server-side, then write the domain change, audit event and outbox event in one database transaction. Idempotency keys are required for retried create/import commands.

## Acceptance criteria
- Duplicate admission numbers within a school are rejected under concurrent requests.
- Cross-school IDs cannot be read, linked or mutated even if guessed.
- Invalid date ordering, duplicate guardians and invalid lifecycle transitions are rejected server-side.
- Guardian notification preferences are independent.
- A class change creates a dated enrolment history record.
- Every status transition records actor, previous state, next state, reason and time.
- Import preview reports row/field errors and does not commit invalid rows silently.
- Student profile and guardian data are usable on a narrow Android viewport.

## Tests still required beyond the initial pure-domain tests
- PostgreSQL uniqueness and tenant-isolation tests under the runtime role.
- Concurrent admission-number insert race.
- Authorization tests for each capability and cross-school identifier probing.
- Transaction rollback when audit/outbox writes fail.
- API and browser end-to-end tests for create, edit, guardian linking, enrolment, withdrawal and re-enrolment.
- File access isolation and guardian consent/notification delivery tests.

## Implementation boundary
The initial TypeScript domain module is pure validation and transition logic. It is not yet connected to a database, server actions, authenticated sessions, RLS, real student data or production UI. Do not expose it as a completed student-management module until those layers and tests are implemented.
