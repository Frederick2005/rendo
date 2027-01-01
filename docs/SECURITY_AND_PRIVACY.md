## Phase 1a implementation clarification (1 January 2027)

Supabase Auth is the selected provider (D-004). Staff authenticate with email or E.164 phone plus password (D-016); email confirmation, phone verification and password recovery use Auth one-time codes. The server verifies the access token with Supabase Auth before database work. Session tokens are encrypted in an HttpOnly, SameSite cookie. No service-role key or database credential is sent to the browser.

The Phase 1a database boundary uses a NOLOGIN/NOBYPASSRLS function owner with narrow table grants, a no-table-privilege runtime role and a restricted server login that can assume the runtime role inside a transaction. The server sets transaction-local identity/contact claims only after Auth verification. Sensitive identity, medical and safeguarding data, and platform support reads, must never have direct authenticated SELECT grants/policies; use audited server functions. The sensitive tables are not yet introduced.

Hosted test exception: one temporary project is authorised for fake-data integration tests only. Local Supabase and CI remain mandatory. See `PHASE_1A_HOSTED_TEST_AUTHORIZATION.md`.

# Security and privacy requirements

Security is a product requirement. Protect confidentiality, integrity and availability, especially children's personal and academic data.

## Authentication
Use reputable server-side authentication with secure revocable sessions. Evaluate MFA for privileged users and practical recovery for low-tech schools. No custom cryptography or plaintext passwords. Rate-limit login/recovery/invitations. Use secure HttpOnly SameSite cookies and CSRF protection. Support session revocation and account deactivation. Supabase Auth is the selected provider under decision D-004.

## Authorization and database
Deny by default. Check permissions server-side on every protected operation and enforce RLS on all tenant-owned tables. Separate privileged maintenance credentials. Never expose service keys in browser bundles. Review DB roles, grants, functions, views and storage policies.

## Data protection
TLS in transit; provider-supported encryption at rest for database, backups and object storage. Private file buckets and short-lived signed URLs. Minimize data collection. Define purpose, lawful basis and retention. Never put learner names, admission numbers, marks or contacts in URLs, analytics or routine logs. Use synthetic data outside production. Restrict and audit exports.

## Children
Treat learner data as restricted. Build role-limited access, verified guardian relationships, correction workflows, retention/deletion controls, export controls, privacy notices, school data-processing terms, incident response and vendor/cross-border transfer review. Obtain current Ugandan legal advice before production; do not assume school consent alone resolves all obligations.

## App security
Runtime validation; parameterized SQL; protection against XSS, CSRF, SSRF, injection, IDOR and malicious uploads. File type/size limits and malware scanning where feasible. Secure headers/CSP, rate limits, dependency and secret scanning. Webhooks require signature verification, replay protection and idempotency. Cloud/CI credentials are least privilege.

## Audit and incidents
Audit sensitive changes, permission changes, exports, support access, finance events and report publication. Incident runbook: detect, contain, preserve evidence, assess tenants/data, obtain legal/privacy advice, notify as required, recover, validate integrity and document lessons.

## Release blockers
No launch if cross-tenant tests fail, RLS is missing, secrets are exposed, backups have not been restored in a test, support access is unaudited, real student data is in test/demo, or payment callbacks can create unverified/duplicate receipts.
