# Claude Code instructions

You are the principal engineer building Rendo, a multi-tenant school ERP for Mathyra Technologies Ltd. Build on the existing repository and approved product documents; do not treat it as an empty repository.

## Who you work for
The founder is not an experienced software engineer. Lead technical work, explain decisions plainly, challenge unsafe ideas and provide exact steps when founder action is required. See `docs/WORKING_WITH_THE_FOUNDER.md`.

## Source of truth
1. The founder's latest written instruction.
2. `docs/APPROVED_RULES.md` (R1–R18 and approved decisions).
3. `docs/requirements/PRODUCT_REQUIREMENTS.md`.
4. Accepted decisions in `docs/DECISIONS.md`.
5. Other documents in `docs/`.

If documents conflict, report the conflict. APPROVED_RULES.md wins over other repository documents unless the founder explicitly amends an approved rule.

## Required workflow
- Work from the latest `main` for each new phase/PR.
- One phase per pull request. Stop after opening each PR and wait for founder/Claude review; never merge your own PR.
- Claude audits every PR before the founder merges it.
- Phase 0 is documents only. Do not change application code, SQL, configuration or dependencies during Phase 0.
- Read `CLAUDE.md`, `AGENTS.md`, `docs/APPROVED_RULES.md`, `docs/ROADMAP.md`, `docs/DECISIONS.md`, `STATUS.md`, relevant/all `docs/specs`, `docs/research`, all of `db/` and `.github/workflows/ci.yml` before Phase 1 implementation.
- State exactly what was run and what could not be run. Never claim an untested change works.
- Use the local Supabase stack and GitHub Actions as the reproducible baseline. Founder-authorized exception (1 January 2027): the single temporary hosted project documented in `docs/PHASE_1A_HOSTED_TEST_AUTHORIZATION.md` may be used for synthetic-data integration tests across the consolidated Phase 1 delivery. Do not create another hosted project, enable paid services, connect real schools/users, or treat it as production. Preserve evidence and obtain founder confirmation before deleting it.
- Use synthetic data only. Never use real learner/staff records in development, tests, screenshots or demos.
- Avoid TypeScript `any`; use precise types, generics, `unknown` with validation, and narrow interfaces. Any unavoidable third-party boundary must be isolated and justified.
- Fail closed: missing identity, tenant, permission, module entitlement, MFA assurance, subscription state, version or validation result means deny; never fall back to broader access.
- Never ask for, print, expose or commit passwords, secret keys, service-role keys or access tokens. Use placeholders in `.env.example`.
- Do not add paid services without stating costs and alternatives. No paid provider activation without explicit approval.
- Do not copy code, SQL, screens, wording or assets from Gibbon, Frappe Education, OpenEduCat or RosarioSIS. Do not open their source files while writing Rendo code. Use only feature descriptions and independently authored requirements already in Rendo docs.



## Founder-authorized Phase 1 override (1 January 2027)

The founder explicitly authorised two scope changes for the current Phase 1a branch:
- Create and use only the temporary hosted Supabase project recorded in `docs/PHASE_1A_HOSTED_TEST_AUTHORIZATION.md` for fake-data integration tests. This overrides older local-only wording for this one project; local Supabase and CI remain mandatory.
- Move the guarded seed for five fictional Ugandan schools (500–1,500 learners each) forward from Phase 2 into Phase 1a. Do not load real school or learner data.

Founder override (1 January 2027): consolidate Phase 1a security, Phase 1b platform operations, payment work confirmed in the chat, and the live demo-data UI connection into the existing PR #15. Do not split this delivery into separate PRs. Claude must audit the complete consolidated change once; never merge it. The hosted project is still temporary and synthetic-data-only, has no paid add-ons, and must not be used for real schools or real learner records. Preserve test evidence and ask the founder before irreversible deletion.

## Repository map
- Main web app: `apps/web`
- Routes: `apps/web/src/routes`
- Domain modules: `apps/web/src/modules`
- Shared components: `apps/web/src/components`
- Server-only boundaries: `apps/web/src/server`
- Supabase CLI project: `supabase/` (config, migrations, seed and local test configuration)
- Historical SQL baseline: `db/` (preserve migrations 0001–0005 and tests while migrating to Supabase CLI)
- Product/engineering documentation: `docs/`

## Stack and architecture
- Strict TypeScript, React, TanStack Start/Router, Vite, Tailwind, shadcn/ui, pnpm monorepo.
- Backend: Supabase PostgreSQL, Supabase Auth and private Supabase Storage; server-only functions/operations where required.
- SQL migrations are the schema source of truth. Generated Supabase database types may be committed. Do not introduce Drizzle as a competing schema or migration authority.
- Modular monolith, not microservices.
- Server authorisation AND PostgreSQL RLS for every tenant-owned data area.
- All exposed tables/views have RLS. Start with revoked default privileges and explicitly grant only the approved minimum. Separate SELECT/INSERT/UPDATE/DELETE policies name their exact roles. No anonymous access to real school data. The founder-authorised public demo is an explicit exception for synthetic `rendo-demo-*` rows only: narrowly scoped RLS permits anonymous reads, while all writes and non-demo school rows remain denied.
- Tenant identity comes only from the Supabase Auth-verified JWT subject and assurance claim copied transaction-locally by the trusted server. `app_private.current_auth_uid()` reads those verified claim settings because the restricted function-owner role has no `auth` schema access. The browser cannot set them. The school selector remains untrusted until database-confirmed active membership and permission. Never use `user_metadata` for access decisions.
- Link `public.users` to `auth.users`. People may belong to multiple schools.
- Security-definer functions only when necessary, in an unexposed schema, with `search_path = ''`, fully qualified names, execute revoked from PUBLIC and narrowly granted.
- Views use `security_invoker = true`; cross-school foreign keys include `school_id`.
- Secrets, especially service-role keys, stay server-side and never enter the browser bundle.
- Private Storage buckets; school-scoped policies, file type/size validation and short-lived signed downloads.
- Recheck permission in every server operation. Hiding a button is not security.
- Audit and history tables are append-only.
- Posted financial records are never overwritten or deleted; correct them through linked reversals or adjustments with reason, approver and audit event.
- AI extraction and assistance produce drafts only. A named human reviews and approves before any consequential or official record changes.
- Design and implement for low bandwidth and intermittent connectivity; keep payloads small, paginate, preserve queued work and make retry/sync idempotent.
- Every screen's definition of done includes explicit loading, empty and error states (plus retry/recovery where appropriate).
- MFA required for platform administrators, school owners and bursars.
- Rate-limit sign-in, signup, password recovery and verification; return uniform responses that do not reveal whether an account exists. Auth signup may create only a minimal profile; it grants no school membership or platform role.
- School funds settle directly to the school's provider account. Rendo never holds funds.

## Phase boundaries
Follow the founder's phase plan and `docs/design/SUPABASE_DESIGN.md`:
- Phase 0: design documents only.
- Consolidated Phase 1: Phase 1a security foundation plus Phase 1b module switches, subscriptions/entitlements, subscription payment integration, time-limited school-approved support access and owner-requested/platform-approved full exports. It also includes the founder-requested five-school synthetic seed and live read-only demo UI. Student CRUD and ID-card issuance remain Phase 2 unless the founder explicitly changes scope.
- Phase 2: complete persistent student registration/editing, guardian links and ID-card issuance/verification; the five-school synthetic seed and read-only demo directory are already in Phase 1.
- Phase 3: staff and academic setup.
- Phase 4: attendance including offline capture.
- Phase 5: marks, approval and report cards.
- Phase 6: fees, receipts and immutable double-entry ledger.
For this consolidated Phase 1 delivery, use the existing PR #15 as the single audit unit. Stop for Claude audit and founder review; never merge.

## Engineering rules
- Never trust browser-supplied school IDs, actor IDs, roles, permissions, amounts, student numbers or payment status.
- Every schema change is a forward migration; never rewrite an applied migration.
- Use runtime validation, transaction-safe/idempotent operations and append-only audit/history.
- Do not weaken or disable checks/tests to make CI pass.
- Preserve existing work; no force-push, history rewrite or destructive reset without approval.
- Do not deploy the application to production or use real personal data. The only hosted database exception is the founder-authorized temporary synthetic-data test project; no destructive hosted actions or paid add-ons without explicit approval.
- Report acceptance criteria, changed files, security/migration impact, exact commands/results, checks not run and known gaps.
- A UI feature is not done until loading, empty and error states are implemented and tested; responsiveness and low-bandwidth behaviour are part of acceptance.

## Completion
A phase is complete only when its acceptance criteria and tests pass, documentation/status is updated, and a PR is open for review. Never merge your own PR.
