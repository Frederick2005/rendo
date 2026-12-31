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
- Every database operation derives the actor from `auth.uid()`, validates an active `school_memberships` row for the requested school and checks the action permission and module entitlement.
- Never use `user_metadata` for authorisation. Do not trust browser-provided actor, role, permission or school values.
- RLS is mandatory on every exposed table and view, including permission/module catalogues. Start from revoked default privileges and grant only the documented allow-list. Separate command policies explicitly name `TO authenticated`; anon receives no school data.
- RLS predicates use database-verified membership and permission helpers in a non-exposed schema. Helpers fail closed. Security-definer functions are exceptional, use `search_path = ''`, fully qualified names, and narrowly granted execute privileges.
- Views use `security_invoker = true`. Tenant-owned foreign keys include `school_id`.
- Server operations repeat permission checks. MFA/AAL2 is required for platform administrators, school owners and bursars.
- Secrets/service-role credentials are server-only. Browser code receives only publishable configuration and the user's scoped session.

## Request lifecycle
1. Resolve verified Supabase Auth session.
2. Resolve actor from `auth.uid()`.
3. Accept selected school only as a candidate; confirm active membership in Postgres.
4. Check permission, module entitlement, record/class assignment and MFA where required.
5. Execute a validated, idempotent operation under the user's JWT; RLS independently enforces row access.
6. Write audit/history and outbox event in the same transaction as the mutation.
7. Return minimal DTOs; never expose secret data or cross-tenant existence.

## Data and migration ownership
- `supabase/` is the CLI project for local development, forward migrations, synthetic seed and database tests.
- Existing `db/migrations/0001` through `0005` and their tests are historical baseline and must retain their meaning. Phase 1 carries them forward into the Supabase migration workflow, then adds forward migrations to replace custom session-setting trust with Auth UID + validated membership/permission. Never rewrite an applied migration.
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
Phase 0–6 use only local Supabase and GitHub Actions. Do not create, modify or deploy to a hosted Supabase project. Before production, decide region, plan, data residency, backup/PITR, RPO/RTO, monitoring and cost after Uganda latency and legal review. Backups must include database and Storage objects, be independently protected and have regular restore drills.
