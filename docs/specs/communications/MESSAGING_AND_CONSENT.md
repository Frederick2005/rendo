# School communications and consent

**Status:** pure message validation, recipient eligibility, quiet-hours calculation, lifecycle rules and delivery summaries implemented with unit tests. Persistence, provider delivery and authenticated audience resolution remain unimplemented.

## Rules

- Messages are school-scoped and carry creator and idempotency identifiers.
- Email, SMS and push have separate body limits.
- Recipients must be linked to the school, verified and opted in for the selected channel.
- Cross-school recipients are suppressed; duplicate recipients are reported to avoid duplicate sends.
- A channel mismatch is not selected for this send.
- Quiet hours support intervals that cross midnight. The caller must resolve the current minute in the recipient's configured IANA timezone; never assume the server timezone.
- Delivery states are explicit: queued, sent, failed and suppressed.
- Message lifecycle transitions are constrained. Retrying failed deliveries must preserve idempotency.

## Production requirements

- Resolve audiences server-side from verified student/guardian/staff relationships and current school memberships. Never accept arbitrary recipient IDs or addresses from the browser.
- Persist templates, audience snapshots, message content, delivery attempts, consent history and provider receipts with tenant-scoped constraints and audit.
- Keep guardian consent/preferences per channel and purpose; provide opt-out and correction flows.
- Use an outbox and provider adapters; sign/verify provider callbacks where supported. Retry transient errors with bounded backoff and idempotency.
- Enforce quiet hours, school-configured local time, rate limits, cost controls and abuse protection.
- Restrict sensitive case/medical data from broad announcements. Preview recipients and content before dispatch.
- Support delivery reports without exposing other recipients' addresses to ordinary users.

Tests still required: transactional outbox, provider webhook spoofing, retries, opt-out races, timezone/DST boundaries, audience membership changes and cross-tenant authorization.