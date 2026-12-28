# Testing and quality

Every PR should pass formatting, lint, typecheck, unit tests, relevant integration tests, tenant/security tests and production build. CI should scan dependencies and secrets. Never waive security tests to make a build green.

## Test layers
- Unit: domain rules, validation, calculations, permissions, state transitions.
- Integration: PostgreSQL constraints, transactions, migrations, RLS, tenant context, provider adapters.
- E2E: admissions, attendance, marks approval, fee recording, report publication.
- Security: cross-tenant read/write denial, IDOR, forged tenant context, privilege escalation, suspended users, export/file isolation, webhook spoof/replay, session revocation.

Use synthetic data only. Never copy a real school's student list into local/test/preview/demo. Do not send learner PII to third-party analytics.

Measure modest Android/network load, common query latency, large roster pagination, imports, reports and concurrent tenant usage. Use bounded queries and server pagination.

Test keyboard use, focus, labels, contrast and common Android browsers. Document supported devices/browsers.

Release checklist: scope done; migrations reviewed; RLS and isolation tests pass; permissions reviewed; audit events present; no secrets/real PII; restore test passed; monitoring/rollback ready; school training/support prepared; privacy notice and data-processing agreement reviewed; production sign-off recorded.
