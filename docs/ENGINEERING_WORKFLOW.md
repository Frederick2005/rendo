# Engineering workflow

## Repository
Single monorepo initially. Include README, CLAUDE.md, AGENTS.md, `.gitignore`, `.editorconfig`, formatting/lint, pinned Node/package manager, lockfile, `.env.example` and GitHub Actions.

## Branches
Short-lived descriptive branches: `feat/student-admissions`, `fix/attendance-timezone`, `chore/ci-quality-gates`, `docs/security-policy`. Small commits. No force-push, history rewrite or destructive reset without approval.

## Pull requests
Describe problem, outcome, scope/non-goals, synthetic-data screenshots, migrations/data impact, permissions/tenant implications, audit events, tests/results and deployment/rollback.

Before adding a dependency, explain purpose, maintenance, licence, bundle impact and whether framework already provides it. Document new environment variables, permissions, APIs and runbooks.

AI coding agent tasks must have narrow acceptance criteria. Inspect before editing. Review security-sensitive diffs and migrations manually. Never provide production secrets or real student records to agents. No unapproved production deployment or destructive database operation.
