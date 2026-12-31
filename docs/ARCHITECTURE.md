# Architecture

## Decision
Rendo is a **modular monolith**: one deployable application with clear domain modules and internal contracts. This fits a small, bootstrapped team. Do not introduce microservices, Kubernetes or event streaming without measured need.

## Approved stack
- Strict TypeScript; React + TanStack Start/Router; Vite.
- Tailwind CSS + shadcn/ui; TanStack Table/Form where useful.
- pnpm monorepo.
- **Supabase backend:** PostgreSQL, Supabase Auth, private Supabase Storage and narrowly scoped server-only functions/operations.
- SQL migrations are the authoritative schema history. Generated Supabase TypeScript types are derived from the database. Drizzle is not a competing schema or migration authority.
- GitHub Actions and the local Supabase CLI stack for verification.
- Provider SDKs remain behind infrastructure adapters.

## Phase 1a implementation addendum

Phase 1 is split into 1a (secure foundation) and 1b (module switches, subscriptions, support-access grants and full-export request/approval). Those 1b capabilities are deferred. The guarded five-school synthetic seed (500–1,500 learners per school) was moved from Phase 2 into 1a by explicit founder request; persistent student CRUD and ID-card workflows remain Phase 2.

The Auth/server adapter uses email or phone plus password, one-time codes for confirmation/phone verification/password recovery, and TOTP MFA. Server route modules dynamically import `.server.ts` handlers so PostgreSQL/Auth code cannot enter browser bundles. The server login password and session-cookie secret are provisioned only in the eventual server secret store and are not committed.

## Layers
1. Presentation: routes, layouts, forms and tables.
2. Application: server operations/use cases, input validation, authentication, authorisation orchestration and transactions.
3. Domain: school, identity, student, admissions, staff, academics, attendance, assessment and finance rules.
4. Infrastructure: Supabase Auth/Postgres/Storage adapters, payment and messaging providers, jobs and observability.
5. Operations: Supabase CLI migrations, local seed/test configuration, backups, recovery, CI and secrets.

Routes are thin. Business rules belong in domain/application services. Server-only modules must never be imported into browser bundles.

## Supabase trust model
- Supabase Auth owns credentials and sessions. `public.users.auth_user_id` is a unique FK to `auth.users(id)`; no password hashes or secrets in public tables.
- Users may belong to multiple schools. A selected school ID is an untrusted request selector, not a credential.
- Every database operation derives the actor from the Supabase Auth-verified JWT subject copied transaction-locally by the trusted server. `app_private.current_auth_uid()` reads that verified subject because the restricted function-owner role has no `auth` schema access. The database validates an active `school_memberships` row for the requested school and checks action permission. Module entitlement enforcement is Phase 1b.
- Never use `user_metadata` for authorisation. Do not trust browser-provided actor, role, permission or school values.
- RLS is mandatory on every exposed table and view, including permission/module catalogues. Start from revoked default privileges and grant only the documented allow-list. Separate command policies explicitly name `TO authenticated`; anon receives no school data.
- RLS predicates use database-verified membership and permission helpers in a non-exposed schema. Helpers fail closed. Security-definer functions are exceptional, use `search_path = ''`, fully qualified names, and narrowly granted execute privileges.
- Views use `security_invoker = true`. Tenant-owned foreign keys include `school_id`.
- Server operations repeat permission checks. MFA/AAL2 is required for platform administrators, school owners and bursars.
- Secrets, database credentials and service-role/secret keys are server-only. The current web adapter stores Auth access/refresh tokens in an encrypted HttpOnly, SameSite cookie; browser JavaScript receives no bearer tokens or database credentials.

## Request lifecycle
1. Resolve verified Supabase Auth session.
2. Server verifies the access token with Supabase Auth and resolves the actor from the verified JWT subject.
3. Accept selected school only as a candidate; confirm active membership in Postgres.
4. Check permission, module entitlement, record/class assignment and MFA where required.
5. Execute a validated, parameterized private command under `rendo_runtime` in an explicit transaction; RLS independently enforces row access. The runtime has no direct table privileges.
6. Write audit/history and outbox event in the same transaction as the mutation.
7. Return minimal DTOs; never expose secret data or cross-tenant existence.

## Data and migration ownership
- `supabase/` is the CLI project for local development, forward migrations, synthetic seed and database tests.
- Existing `db/migrations/0001` through `0005` and their tests are historical baseline and must retain their meaning. Phase 1a carries them forward into Supabase CLI migrations, then adds forward migrations for Auth linkage, trusted transaction-local claims, least-privilege roles, RLS helpers and server-only commands. The custom identity helper accepts only claims copied by the Auth-verifying server, never client-supplied values. Never rewrite an applied migration.
- All schema changes are reviewed SQL migrations. Every tenant table carries `school_id`; composite FKs prevent cross-school references.
- Audit, event history, published results and posted financial records are append-only or corrected through explicit new events/reversals.

## Storage and server operations
Supabase Storage buckets are private. Object access checks school membership, permission and row relationship. Validate file signatures/type and size server-side; downloads use short-lived signed URLs minted after fresh authorisation. Never persist signed URLs or put personal information in object paths.

Server operations perform session resolution, schema validation, membership, permission, module and MFA checks before a transaction. Use narrow database functions only for atomic privileged transitions. Never trust client-supplied identity, student numbers, balances, grades or payment status.

## Product scope
First release: school setup, students, admissions, staff, academic structure/classes, attendance, marks/report cards and fees. Timetables, parent portal and parent messaging are explicitly excluded. Later modules attach to canonical student, guardian, staff, class, academic period, audit, module entitlement and outbox records rather than creating duplicate sources of truth.

## Scale direction
Long-term design target: 10,000+ schools and roughly 8–10 million learners; this is not a launch-day performance claim. Start with managed PostgreSQL, pooling, indexes, pagination and bounded queries. Add replicas, caching, partitioning or durable job infrastructure only when measurements justify them. Load-test morning attendance, marks deadlines and fee deadlines before expansion.

## Operations and deployment
Local Supabase and GitHub Actions remain the reproducible baseline. The founder authorised one temporary hosted Supabase project for synthetic Phase 1a integration tests only; see `docs/PHASE_1A_HOSTED_TEST_AUTHORIZATION.md`. This is not production authorisation. Before production, decide region, plan, data residency, backup/PITR, RPO/RTO, monitoring and cost after Uganda latency and legal review. Backups must include database and Storage objects, be independently protected and have regular restore drills.
