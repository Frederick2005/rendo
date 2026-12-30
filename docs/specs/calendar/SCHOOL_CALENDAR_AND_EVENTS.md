# School calendar and events

**Status:** pure event validation, date/time rules, lifecycle and school closure lookup implemented with unit tests. Persistent calendars, recurrence, timetable integration and UI remain unimplemented.

## Rules

- Events are scoped to a school and academic year.
- Event kinds include holiday, closure, exam, deadline, meeting and activity.
- All-day events use date ranges; timed events use explicit 24-hour local times and a school timezone.
- Event audiences may be limited to selected classes.
- Draft and cancelled holidays/closures do not close the school; only published school-scoped holiday/closure events do.
- Event state transitions are constrained.

## Production requirements

- Persist school calendars, events, audience snapshots, publication/cancellation history and creator/approver audit.
- Validate IANA timezone names server-side and define daylight-saving handling for regions that observe it.
- Add recurring events, term calendars, academic-year rollover and event exceptions.
- Integrate closures with timetable, attendance, leave working-day calculations, exams and parent communications.
- Add audience permissions and prevent unrelated classes or guardians from seeing restricted events.
- Provide calendar views, mobile notices, print/export and offline read access.

Tests still required: recurring events, timezone/DST boundaries, academic-year rollover, audience authorization, cancellation notifications and integration with timetable/attendance.
