# Timetable scheduling and conflict rules

**Status:** pure slot validation and conflict detection implemented with unit tests. Persistence, versioning, permissions, UI and concurrency-safe publication remain unimplemented.

## Slot model

A timetable slot identifies a weekday, start/end minute, class, teacher, subject, optional room and optional learner cohorts. Minutes are measured from local midnight; weekday numbering is ISO-style (Monday = 1, Sunday = 7). School timezone and calendar interpretation belong to the persisted timetable version, not the browser's implicit timezone.

## Conflict rules

Two slots conflict only when they occur on the same weekday and their time intervals overlap. Back-to-back slots are valid.

- A teacher cannot be assigned to two overlapping slots.
- A class cannot attend two overlapping slots.
- A room cannot host two overlapping slots.
- A learner cohort cannot be assigned to overlapping slots, even if the class, teacher and room differ.
- Slot identifiers must be unique within a timetable version.
- Slot intervals must use whole minutes in the range 0–1440 and end after they start. A single slot cannot cross midnight.

The pure validator is in `apps/web/src/modules/timetable/schedule.ts`. It does not establish that referenced teachers, rooms, classes or cohorts exist or belong to the same school; those checks must be enforced by server services and database foreign keys.

## Required production workflow

- Persist draft timetable versions scoped to a school and academic year.
- Resolve teacher/class/room/cohort references from trusted school-owned records.
- Support periods, breaks, rotation days, school calendars, optional room constraints and teacher availability.
- Run conflict validation server-side on every write and again during publication.
- Publish atomically using a version check/lock so concurrent edits cannot publish conflicting schedules.
- Preserve previously published versions and effective dates for audit; do not overwrite a timetable already used for attendance or historical reports.
- Support authorized substitution/cover assignments as dated overlays with their own conflict checks and audit trail.
- Provide teacher, class, room and learner timetable views, print/export and low-bandwidth mobile access.

## Acceptance tests still required

- Cross-school reference rejection and authorization for every read/write.
- Concurrent slot edits and competing publish attempts.
- Teacher availability, room capacity/features, rotation days and school holidays.
- Version history, rollback/republish and effective-date boundaries.
- Cover/substitution collision checks and audit history.
