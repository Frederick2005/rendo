# Learning assignments and submissions

**Status:** assignment configuration, lifecycle, submission attempt, late-work and grading validation implemented with unit tests. Persistent resources, uploads, roster authorization and learner/teacher UI remain unimplemented.

## Rules

- Assignments are scoped to a school, academic year, class, subject and teacher.
- Draft assignments must be published with a timestamp before learners can submit.
- Due dates cannot precede publication dates.
- Late work is rejected unless explicitly enabled.
- Attempts are sequential and bounded by the configured maximum.
- Submission records identify learner, assignment, school, timestamp, attempt and attachment references.
- Scores are bounded by the configured maximum; grading feedback is required.
- Formal assessment marks and report-card results remain separate from learning activity unless a deliberate, audited assessment integration is designed.

## Production requirements

- Derive class rosters and teacher assignment from effective enrolment/subject allocation, never from client-supplied learner IDs alone.
- Store resources and submission files privately with authorization on every upload/download.
- Add assignment drafts, publication, close/reopen permissions, due-date extension policy, resubmission and teacher feedback.
- Add offline-friendly draft composition and safe retry/idempotency for uploads and submissions.
- Record immutable submission versions and feedback history; do not overwrite prior submitted work.
- Support rubric-based feedback, accessibility and low-bandwidth downloads.
- Build learner and teacher views with due dates, missing/late states, attachments and progress summaries.

Tests still required: concurrent attempt creation, roster changes after publication, upload scanning and authorization, duplicate retry, extension approvals, immutable feedback history and cross-school access.