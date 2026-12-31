# Academic structure and student enrolment

**Status:** typed validation and state transition rules implemented; database migration and UI remain in progress.

## Scope
- Academic years and terms with school-local names, dates and lifecycle.
- Class levels, classes, streams and school subjects.
- Subject offerings for a class and academic year.
- Student enrolments per academic year, preserving prior years.
- Capacity-aware stream placement and dated transfer history.

## Rules
- One active academic year per school. Draft future years may be prepared while the current year is active.
- Terms must fall entirely within their parent academic year; term numbers are unique within a year.
- Class, stream and subject identifiers are school-scoped. A stream must belong to the selected class.
- A student may have at most one enrolment record per academic year. Moving classes creates an audited change; it must not overwrite the student's permanent identity or prior academic-year enrolment.
- Stream capacity is checked inside a transaction while locking the stream row to prevent concurrent over-allocation.
- Active enrolments require an active academic year and an enrolled student.
- Withdrawals and reactivations require a reason. Completed enrolments are terminal.
- Roll numbers are unique within a class/stream and academic year when supplied.
- Every school-owned row is tenant-scoped and protected by RLS.

## Permissions
academics.years.manage, academics.terms.manage, academics.classes.manage, academics.subjects.manage, students.enrolments.read, students.enrolments.manage, students.progression.manage.

## Acceptance criteria
- Overlapping/invalid academic date ranges are rejected.
- Terms cannot escape academic-year boundaries.
- Class/stream references cannot cross schools.
- Concurrent enrolment attempts cannot exceed stream capacity.
- Duplicate student/year enrolments and roll numbers are rejected.
- A class transfer preserves history and requires an effective date and reason.
- Previous years remain queryable after promotion.
- Cross-school reads and writes are denied by RLS and service authorization.
