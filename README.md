# Rendo

A multi-tenant school management system (School ERP) by **Mathyra Technologies Ltd**. First market: Uganda.

**Status:** Phase 1a secure foundation is under implementation and review. The repository contains Auth/server security routes, forward Supabase migrations, a guarded five-school synthetic seed and security tests. This is not production-ready; no real school or learner data is present. See [STATUS.md](STATUS.md) and the [Phase 1a security implementation record](docs/PHASE_1A_SECURITY_IMPLEMENTATION.md).

## Repository layout

- `apps/web`: TanStack Start web application
- `packages`: shared packages introduced when needed
- `supabase`: Supabase CLI configuration, forward migrations, synthetic seed and local security tests
- `db`: original PostgreSQL migrations 0001–0005 and historical domain tests; do not edit their meaning
- `docs`: product requirements, architecture, security and delivery decisions
- `tests`: automated application tests
- `scripts`: development and verification scripts

## Where to look

| You want | File |
| --- | --- |
| Current progress and next step | [STATUS.md](STATUS.md) |
| Stages and completion tests | [docs/ROADMAP.md](docs/ROADMAP.md) |
| Phase 1a implementation and test evidence | [docs/PHASE_1A_SECURITY_IMPLEMENTATION.md](docs/PHASE_1A_SECURITY_IMPLEMENTATION.md) |
| Temporary hosted test authorization | [docs/PHASE_1A_HOSTED_TEST_AUTHORIZATION.md](docs/PHASE_1A_HOSTED_TEST_AUTHORIZATION.md) |\n| Platform administrator bootstrap | [docs/runbooks/PLATFORM_ADMIN_BOOTSTRAP.md](docs/runbooks/PLATFORM_ADMIN_BOOTSTRAP.md) |\n| MFA recovery | [docs/runbooks/MFA_RECOVERY.md](docs/runbooks/MFA_RECOVERY.md) |
| Full product requirements | [docs/requirements/PRODUCT_REQUIREMENTS.md](docs/requirements/PRODUCT_REQUIREMENTS.md) |
| Rules R1–R18 and decisions | [docs/APPROVED_RULES.md](docs/APPROVED_RULES.md), [docs/DECISIONS.md](docs/DECISIONS.md) |
| Architecture and security | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/SECURITY_AND_PRIVACY.md](docs/SECURITY_AND_PRIVACY.md) |

## Run it locally

You need Node.js 22, pnpm 10 and Docker.

```bash
corepack enable
pnpm install
supabase start
supabase db reset
pnpm dev
```

Open http://localhost:3000. The guarded seed creates five fictional Ugandan schools with 500–1,500 learners each. It refuses to run if a school already exists; use only a fresh disposable local database.

Run the Phase 1a database security test:

```bash
psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" \
  --set ON_ERROR_STOP=1 \
  --file supabase/tests/phase_1a_security.sql
bash supabase/tests/phase_1a_data_api.sh
```

Run all repository checks with `pnpm check`. The CI workflow also starts a fresh local Supabase stack and runs the security test. The temporary hosted project is for synthetic integration testing only; it is not a production environment.

Never commit real `.env` values, database URLs/passwords, service-role keys or session secrets. The browser may receive only the Supabase publishable key; all database connection credentials and session encryption secrets are server-only.
