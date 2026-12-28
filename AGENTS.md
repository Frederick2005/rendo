# Repository instructions for all coding agents

## Repository layout

- `apps/web`: the main TanStack Start web application
- `apps/web/src/routes`: file-based routes and role/workspace route groups
- `apps/web/src/modules`: domain modules; keep business logic within its domain
- `apps/web/src/components`: shared application layouts, navigation and components
- `apps/web/src/server`: server-only authentication, authorization, tenancy, storage and integrations
- `apps/web/src/hooks`, `styles`, `utils`: cross-cutting frontend code
- `apps/web/public`: static web assets
- `packages`: shared packages only when more than one app needs them
- `docs`: product, architecture, security and engineering source documents
- `tests`: automated tests
- `scripts`: repository scripts

Do not create placeholder business functionality merely to fill directories. Use TanStack file-based routing conventions when adding route files. Keep server-only code out of browser imports.

## Source of truth

- Order of precedence: see `CLAUDE.md`
- Requirements: `docs/requirements/PRODUCT_REQUIREMENTS.md`
- Approved rules: `docs/APPROVED_RULES.md`
- Stages: `docs/ROADMAP.md`; progress: `STATUS.md`
- Product: `docs/PRODUCT_VISION.md`
- Architecture: `docs/ARCHITECTURE.md`
- Tenancy/access: `docs/TENANCY_AND_ACCESS.md`
- Database: `docs/DATABASE_STANDARDS.md`
- Security/privacy: `docs/SECURITY_AND_PRIVACY.md`
- Scope: `docs/MODULES_AND_ROADMAP.md`
- Offline: `docs/OFFLINE_AND_SYNC.md`
- Integrations/AI: `docs/INTEGRATIONS_AND_AI.md`
- UX: `docs/UX_AND_DESIGN_SYSTEM.md`
- Quality: `docs/TESTING_AND_QUALITY.md`
- Operations: `docs/DEPLOYMENT_AND_RECOVERY.md`
- Workflow/decisions/plan: `docs/ENGINEERING_WORKFLOW.md`, `docs/DECISIONS.md`, `docs/IMPLEMENTATION_PLAN.md`

Read relevant documents before coding. If code and docs conflict, stop and report; do not silently change decisions.

Use strict TypeScript, runtime validation, server-side authorization, RLS, migrations, synthetic fixtures, least-privilege secrets and tests. Do not add vendors/dependencies without explaining cost, security and maintenance implications. Never claim checks passed without running them.

Completion report: changes, files, migrations/security impact, commands and results, unresolved risks.
