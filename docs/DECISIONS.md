# Decision register

## Accepted
- D-001 Product: Rendo (formerly working name SchoolOS), company Mathyra Technologies Ltd, based in Mbarara; first market Uganda; Africa ambition.
- D-002 Architecture: modular monolith; no microservices initially.
- D-003 Stack: strict TypeScript, React, TanStack Start/Router, Vite, Tailwind, shadcn/ui and pnpm monorepo.
- D-004 Data/backend (2027-01-01): Supabase is the backend platform: PostgreSQL, Supabase Auth, private Supabase Storage and narrowly scoped server-only operations/functions. SQL migrations are authoritative. This replaces the earlier Better Auth and undecided database-host proposals, and Drizzle where it conflicts. Do not add Drizzle as a second schema/migration authority.
- D-005 Tenancy: school is initial tenant; users can belong to multiple schools; roles are school-scoped.
- D-006 Availability and recovery: design for high availability (HA), cross-region recovery, point-in-time recovery (PITR), and immutable independent backups. Recovery objectives, region, retention, plan and cost must be tested and agreed before production; no single project/account is the only backup.
- D-023 Database access control: PostgreSQL RLS is mandatory for every exposed table/view; fail closed; server authorisation and database enforcement both apply. Exposed schemas start with revoked privileges and an explicit least-privilege grant allow-list; authenticated clients have no direct table writes.
- D-007 School funds: Mathyra/Rendo never holds school fee money; provider settles to school; Rendo reconciles verified events.
- D-008 AI: extraction produces drafts; human approval before official record changes.
- D-009 Delivery: Uganda-first, mobile-first, low-bandwidth, offline-aware; core modules before advanced modules.
- D-010 Product is named Rendo. Repository: private, named `rendo`.
- D-011 The five-stage roadmap is superseded by the founder's phase-per-PR delivery instruction dated 2027-01-01; each phase is its own PR and work stops for review.
- D-012 Fee accounting uses an immutable double-entry ledger from the first finance release (rule R12).
- D-013 Modules are switched on per school; the server and database enforce this, not only the menu.
- D-014 Full data export requires platform-owner release after a school-owner request. There is no promised response time. This is a legal/contract risk requiring Ugandan counsel review before pilot; lawful data-subject or statutory access obligations must not be blocked by subscription status.
- D-015 First release supports nursery/primary and secondary (S1–S6).
- D-016 Staff sign in with email or phone plus password. SMS is only for phone verification and password reset.
- D-017 Code is written by the founder and Claude; every change goes through a pull request and automated checks. Claude audits every PR before the founder merges.
- D-018 Global account tables are protected by RLS; account creation and sign-in lookup use narrow Supabase Auth-backed paths, not public account enumeration.
- D-019 Authentication identity is Supabase Auth `auth.users`, linked one-to-one to `public.users` by a unique foreign key. Credentials are never stored in Rendo tables.
- D-020 School selection is only a requested tenant selector. Database policies validate the authenticated `auth.uid()` against active school membership and action permission on every request. Never use `user_metadata` for authorisation.
- D-021 Platform administrators, school owners and bursars must satisfy Supabase MFA/AAL2 for privileged operations.
- D-022 First-release scope: school setup, students, admissions, staff, academic structure/classes, attendance, marks/report cards and fees. Timetables, parent portal and parent messaging are not in the first release.
- D-024 Offline command identity: device-local IDs may identify queued commands, but server-owned school records receive authoritative IDs from the database; each offline command carries an idempotency key and the row/version it observed.
- D-025 (2027-01-01) Delivery split: Phase 1 is divided into 1a (secure foundation) and 1b (module switches, subscriptions, support-access grants and full-export request/approval). Phase 1b is deferred and must not be pulled into the 1a PR.
- D-026 (2027-01-01) Temporary test environment: the founder authorised one temporary hosted Supabase project for fake-data Phase 1a integration tests. It is not production; no paid add-ons or real user/school data. Local Supabase and GitHub Actions remain mandatory. See `docs/PHASE_1A_HOSTED_TEST_AUTHORIZATION.md`.
- D-027 (2027-01-01) Synthetic seed timing: move the guarded seed for five fictional Ugandan schools (500–1,500 learners each) from Phase 2 into Phase 1a for demos and integration tests. This does not move persistent student CRUD or ID-card workflows into Phase 1a.

- D-028 (2027-01-01) Workflow delivery order: persistent student registration/enrolment first, then staff and academic setup, then marks entry/approval/report cards, then attendance, then school fees. Marks are deliberately ahead of attendance. Each unit is a separate PR and waits for Claude's audit before the next begins.
- D-029 (2027-01-01) Scope freeze: stop all new work on subscription billing, payments, plan pricing and the export pipeline until the founder explicitly reopens it. Payment processing remains disabled. Use synthetic test data only; do not introduce paid billing or live payment flows as part of the school-workflow phases.
- D-030 (2027-01-01) Demo access boundary: synthetic demo seed and authenticated demo-read setup are test-only (`supabase/seed.sql` and `supabase/tests/demo_access_setup.sql`), never production seed/migration data. Public/anonymous demo access is removed by forward migration. Demo API routes require a verified sign-in and active school permission, and remain disabled unless `RENDO_DEMO_ACCESS_ENABLED=true`; only the Rendo Test deployment may enable that flag.

## Superseded proposals (do not implement)
- P-001 Better Auth for sign-in — rejected by D-004; use Supabase Auth.
- P-002 (historical; superseded by D-004/D-020/D-023): offline screens with local storage and a sync interface, IDs created on the device, rows carry a version.
- P-003 Neon or another undecided database host — replaced by Supabase backend decision.
- P-004 (historical; superseded/expanded by D-006): pilot backups: point-in-time restore, daily encrypted copy with a second provider, monthly restore test.
- P-005 Drizzle ORM/schema ownership — superseded by D-004; SQL migrations are authoritative and generated Supabase types are derived.
- P-006 Provider-neutral object storage — superseded by D-004; use private Supabase Storage behind a narrow adapter, subject to region, legal and cost review.

## Open — record before production decision
- O-001 Production Supabase region/plan, latency from Uganda, data residency, PITR/backup features, retention, cost and portability. The temporary Ireland test project is not a production-region decision.
- O-002 Exact Supabase Auth phone recovery OTP flow and local test-OTP configuration, verified against the pinned CLI/Auth version before implementation.
- O-003 SMS provider contract, sender ID, OTP route, carrier fees and current pricing. Africa's Talking is the initial Uganda candidate; no paid activation in Phase 0.
- O-004 Job execution mechanism for later asynchronous tasks; use server-only operations initially and choose a durable runner only when justified.
- O-005 Payment provider merchant model, direct school settlement, webhook signing, settlement reports, fees and local regulatory fit.
- O-006 EMIS/UNEB official specs, credentials, approval and test environment.
- O-007 Data protection registration, DPIA, controller/processor terms, child-data legal basis, cross-border processing and retention rules.
- O-008 Exact field-level access rules for medical/safeguarding data, finance approval thresholds and assessment approval separation.

For each new ADR include ID/date/status, context, options, decision/reasons, security/privacy impact, cost/operations impact and revisit trigger.

## Implementation note
Phase 0 is documentation only. `docs/design/SUPABASE_DESIGN.md` defines the first-release data model, auth and tenant model, permission matrix, Storage, server operations, offline attendance, audit, backups and threat controls. Phase 1 must preserve the meaning of existing migrations 0001–0005 and implement Supabase-compatible security through forward migrations; do not edit historical migration files to disguise the migration history. The historical proposals P-002 and P-004 are retained for traceability and are not instructions to implement device-authoritative IDs or to omit independent backups.


## Implementation clarifications

D-020 remains the security invariant: only the Supabase Auth identity may determine the user. In the current server adapter, the restricted function-owner role has no `auth` schema access, so `app_private.current_auth_uid()` reads the JWT subject from transaction-local settings populated only after the server verifies the access token with Supabase Auth. This is not a client-supplied identity and does not relax D-020. The server never derives authorisation from `user_metadata`.
