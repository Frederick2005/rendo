# Individual support plans and accommodations

**Status:** pure plan validation, date rules, lifecycle and access-tier comparison implemented with unit tests. Persistence, detailed needs records, approvals and server authorization remain unimplemented.

## Rules

- Plans are school-scoped and linked to an authoritative learner and responsible staff owner.
- Each plan records support needs, practical accommodations, start date and review date.
- Review and end dates must be valid and within the plan period.
- Plans have draft, active, under-review and closed states.
- Access tiers are assigned staff, support team and designated lead; higher tiers may access lower-tier records.

## Production requirements

- Minimize sensitive information and store only what is necessary to deliver agreed support.
- Separate restricted support-plan records and attachments from ordinary student profile data.
- Enforce record-level authorization on every server query, search, export and file download; a client-side role check is insufficient.
- Keep an append-only change history, review outcomes, responsible staff, consent/guardian communication where appropriate and dated accommodation versions.
- Avoid diagnostic labels or automated decisions unless the school has a lawful, clinically appropriate process and human review.
- Provide review reminders and access revocation when staff leave or responsibilities change.

Tests still required: tenant isolation, staff reassignment, access audit, file access, review reminder idempotency, retention and correction history.