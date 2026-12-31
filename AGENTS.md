# Repository instructions for all coding agents

## Repository layout
- `apps/web`: main TanStack Start web application.
- `apps/web/src/routes`: file-based routes.
- `apps/web/src/modules`: domain modules and business rules.
- `apps/web/src/components`: shared UI and navigation.
- `apps/web/src/server`: server-only authentication, authorisation, tenancy, Storage and integrations.
- `packages`: shared packages only where multiple apps need them.
- `supabase/`: Supabase CLI project, local config, migrations, seed and database tests.
- `db/`: historical migrations 0001–0005 and their original tests; preserve their meaning and use forward migrations for Supabase adaptation.
- `docs/`: product, architecture, security, design and engineering source documents.
- `tests/`: application and end-to-end tests.
- `scripts/`: repository scripts.

Do not create placeholder business functionality merely to fill directories. Keep server-only code out of browser imports.

## Source of truth and workflow
- Follow precedence in `CLAUDE.md`. `docs/APPROVED_RULES.md` wins over other repository documents unless the founder explicitly changes an approved rule.
- Read the current phase's required documents before changing files. Phase 1 requires the full read list in CLAUDE.md, including every file in `docs/specs`, `docs/research`, `db/` and `.github/workflows/ci.yml`.
- One phase per PR. Start each phase from latest `main`. Stop after opening the PR; never merge. Claude audits every PR before founder merge.
- Phase 0 is documents only. Do not change code, SQL, dependencies or configuration in that phase.
- Use only local Supabase and GitHub Actions. Do not create/change/deploy any hosted Supabase project.
- Use synthetic data only. Never commit or expose passwords, secrets, service-role keys or access tokens; use placeholders in `.env.example`.
- Do not copy code, SQL, screens, wording or assets from Gibbon, Frappe Education, OpenEduCat or RosarioSIS, and do not open their source files while writing Rendo code.
- Do not add paid services without explaining cost and alternatives. No paid activation without founder approval.

## Stack and security
- Strict TypeScript; React, TanStack Start/Router, Vite, Tailwind, shadcn/ui, pnpm workspaces.
- Supabase PostgreSQL, Auth and private Storage are the backend. SQL migrations are authoritative; generated Supabase types are derived. Do not use Drizzle as a competing schema authority.
- Modular monolith, not microservices.
- Server authorisation and RLS both enforce access. Every exposed table/view has RLS; revoke default anon/authenticated/PUBLIC privileges and grant only a reviewed allow-list.
- Separate SELECT/INSERT/UPDATE/DELETE policies explicitly name `TO authenticated`. No anon access to school data. Catalog tables also require RLS.
- Identity derives from `auth.uid()`, linked to `public.users.auth_user_id`. School selector is untrusted until active membership and permission are verified in the database. Never authorise from `user_metadata`.
- Security-definer functions only when necessary, in an unexposed schema, `search_path = ''`, fully qualified names, narrow execute grants. Views use `security_invoker = true`.
- Every tenant foreign key includes `school_id`; secrets remain server-side; private Storage uses school policies, validated type/size and short-lived signed URLs.
- Check permission in every server operation; append-only audit/history; MFA for platform admins, school owners and bursars; rate-limit auth/recovery/verification and avoid account enumeration.
- Rendo never holds school funds.

## Quality and completion
- Do not weaken or disable checks.
- Every schema change is a forward migration. Test allowed, invalid, unauthorised, signed-out and other-school cases.
- Include automated exposed-schema RLS/grant checks and browser-bundle secret-name checks.
- Say exactly what commands ran and their results; identify what could not be run. Never claim untested behaviour works.
- Update `STATUS.md`, decisions and handoff docs when meaningful work is completed.
- Preserve existing work; no force-push, history rewrite or destructive reset without approval.
