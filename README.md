# Rendo

A multi-tenant school management system (School ERP) by **Mathyra Technologies Ltd**. First market: Mbarara, Uganda.

**Status:** Stage 1 (project foundation). The application scaffold is in `apps/web`; it stores no school data yet. See [STATUS.md](STATUS.md).

## Repository layout

- `apps/web`: main TanStack Start web application
- `packages`: shared packages introduced when needed
- `docs`: product requirements, architecture, security and delivery decisions
- `tests`: automated tests
- `scripts`: development and verification scripts

## Where to look

| You want | File |
| --- | --- |
| Current progress and next step | [STATUS.md](STATUS.md) |
| Stages and completion tests | [docs/ROADMAP.md](docs/ROADMAP.md) |
| Full product requirements | [docs/requirements/PRODUCT_REQUIREMENTS.md](docs/requirements/PRODUCT_REQUIREMENTS.md) |
| Rules R1–R18 and decisions | [docs/APPROVED_RULES.md](docs/APPROVED_RULES.md) |
| Architecture and security | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/SECURITY_AND_PRIVACY.md](docs/SECURITY_AND_PRIVACY.md) |
| Questions awaiting the founder | [docs/OPEN_QUESTIONS.md](docs/OPEN_QUESTIONS.md) |

## Run it locally

You need Node.js 22 and pnpm 10.

```bash
corepack enable
pnpm install
pnpm dev
```

Open http://localhost:3000. Run all repository checks with `pnpm check`.
