# Behaviour and restricted case management

**Status:** pure case validation, lifecycle, assignment requirements and access-level comparison implemented with unit tests. Persistent records, audit history and server-side policy enforcement remain unimplemented.

## Rules

- Cases are school-scoped and linked to an authoritative learner record.
- Every case has a reporter, category, occurrence time, concise summary, severity and access level.
- Cases progressing beyond recorded require an assigned responsible person.
- Critical cases require senior leadership or designated safeguarding access.
- Closure requires a meaningful reason.
- Access levels are minimum required levels; a higher-level actor may access lower-level cases, never the reverse.

## Production requirements

- Treat safeguarding, medical and other sensitive case details as restricted data with separate capabilities, explicit audit and strict retention rules.
- Implement server-side authorization for list, search, detail, attachments, export and notifications. Hiding UI controls is not authorization.
- Keep append-only case events and before/after history; restrict edits to corrections with reason.
- Separate general behaviour records from safeguarding referrals and sensitive attachments.
- Define escalation and response workflows with designated officers, due dates and secure notifications.
- Parent communication must be a separate authorized action with a reviewed disclosure payload.
- Never include sensitive case content in ordinary analytics, broad announcements or general staff exports.

Tests still required: cross-tenant isolation, role matrix, attachment access, escalation SLA, immutable audit events, export controls and retention/deletion/legal-hold policy.