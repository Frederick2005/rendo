# Mobile-first, low-bandwidth and offline

Offline support should be deliberate; do not pretend the whole ERP can safely work offline.

## Candidate workflows
After online MVP stability: teacher attendance capture, lesson/assessment mark drafts and selected data-entry forms. Finance posting, role changes, report publication and other high-risk actions remain online-authoritative initially.

## Sync rules
- Server remains authoritative.
- Each queued operation has client-generated idempotency ID, timestamp, actor, school context, schema version and sync status.
- Re-check membership and permissions at sync time.
- Minimize cached sensitive data; encrypt local data where platform allows.
- Visible sync state, retry and failure explanation; never silently discard.
- A queued action is not server-confirmed.

## Conflicts
Attendance duplicates are idempotent; corrections need reason/permission. Concurrent mark edits are detected; never silently last-write-wins approved marks. Sensitive student profile conflicts require authorized resolution. No offline final finance posting or receipt issuance in initial design. Use versions/optimistic concurrency and audit conflict resolution.

Test airplane mode, network changes, duplicate retries, expired sessions, revoked membership, restart, app update with queued work, conflicts and low storage. Synthetic data only.
