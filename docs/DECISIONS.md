# Decision register

## Accepted
- D-001 Product: Rendo (formerly working name SchoolOS), company Mathyra Technologies Ltd; first market Uganda; Africa ambition.
- D-002 Architecture: modular monolith; no microservices initially.
- D-003 Stack: strict TypeScript, React, TanStack Start/Router, Vite, Tailwind, shadcn/ui and pnpm monorepo.
- D-004 Data/backend (2027-01-01): Supabase is the backend platform: PostgreSQL, Supabase Auth, private Supabase Storage and narrowly scoped server-only operations/functions. SQL migrations are authoritative. This replaces the earlier Better Auth and undecided database-host proposals, and Drizzle where it conflicts. Do not add Drizzle as a second schema/migration authority.
- D-005 Tenancy: school is initial tenant; users can belong to multiple schools; roles are school-scoped.
- D-006 Security: PostgreSQL RLS is mandatory for every exposed tenant table/view; fail closed; server authorisation and RLS both apply.
- D-007 School funds: Mathyra/Rendo never holds school fee money; provider settles to school; Rendo reconciles verified events.
- D-008 AI: extraction produces drafts; human approval before official record changes.
- D-009 Delivery: Uganda-first, mobile-first, low-bandwidth, offline-aware; core modules before advanced modules.
- D-010 Product is named Rendo. Repository: private, named `rendo`.
- D-011 The five-stage roadmap is superseded by the founder's phase-per-PR delivery instruction dated 2027-01-01; each phase is its own PR and work stops for review.
- D-012 Fee accounting uses an immutable double-entry ledger from the first finance release (rule R12).
- D-013 Modules are switched on per school; the server and database enforce this, not only the menu.
- D-014 Full data export requires platform-owner release after a school-owner request; this is a legal/contract risk requiring Ugandan counsel review before pilot.
- D-015 First release supports nursery/primary and secondary (S1–S6).
- D-016 Staff sign in with email or phone plus password. SMS is only for phone verification and password reset.
- D-017 Code is written by the founder and Claude; every change goes through a pull request and automated checks. Claude audits every PR before the founder merges.
- D-018 Global account tables are protected by RLS; account creation and sign-in lookup use narrow Supabase Auth-backed paths, not public account enumeration.
- D-019 Authentication identity is Supabase Auth `auth.users`, linked one-to-one to `public.users` by a unique foreign key. Credentials are never stored in Rendo tables.
- D-020 School selection is only a requested tenant selector. Database policies validate the authenticated `auth.uid()` against active school membership and action permission on every request. Never use `user_metadata` for authorisation.
- D-021 Platform administrators, school owners and bursars must satisfy Supabase MFA/AAL2 for privileged operations.
- D-022 First-release scope: school setup, students, admissions, staff, academic structure/classes, attendance, marks/report cards and fees. Timetables, parent portal and parent messaging are not in the first release.

## Superseded proposals (do not implement)
- P-001 Better Auth for sign-in — rejected by D-004; use Supabase Auth.
- P-002 Drizzle ORM/schema ownership — rejected where it conflicts with Supabase SQL migrations and generated Supabase types.
- P-003 Neon or another undecided database host — replaced by Supabase backend decision.
- P-004 Provider-neutral object storage — use Supabase Storage behind a narrow adapter for this release; production region/backup selection remains subject to legal and cost review.

## Open — record before production decision
- O-001 Supabase hosted region/plan, latency from Uganda, data residency, PITR/backup features, retention, cost and portability. No hosted project may be created or changed during the current phases.
- O-002 Exact Supabase Auth phone recovery OTP flow and local test-OTP configuration, verified against the pinned CLI/Auth version before implementation.
- O-003 SMS provider contract, sender ID, OTP route, carrier fees and current pricing. Africa's Talking is the initial Uganda candidate; no paid activation in Phase 0.
- O-004 Job execution mechanism for later asynchronous tasks; use server-only operations initially and choose a durable runner only when justified.
- O-005 Payment provider merchant model, direct school settlement, webhook signing, settlement reports, fees and local regulatory fit.
- O-006 EMIS/UNEB official specs, credentials, approval and test environment.
- O-007 Data protection registration, DPIA, controller/processor terms, child-data legal basis, cross-border processing and retention rules.
- O-008 Exact field-level access rules for medical/safeguarding data, finance approval thresholds and assessment approval separation.

For each new ADR include ID/date/status, context, options, decision/reasons, security/privacy impact, cost/operations impact and revisit trigger.

## Implementation note
Phase 0 is documentation only. `docs/design/SUPABASE_DESIGN.md` defines the first-release data model, auth and tenant model, permission matrix, Storage, server operations, offline attendance, audit, backups and threat controls. Phase 1 must preserve the meaning of existing migrations 0001–0005 and implement Supabase-compatible security through forward migrations; do not edit historical migration files to disguise the migration history.
