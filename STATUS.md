# Status

Last updated: 30 December 2026

**Stage 1: repository foundation and frontend module-preview milestone.**

- [x] Requirements and starter documents reviewed
- [x] Product, architecture, security and delivery documents assembled
- [x] TanStack Start application scaffold created
- [x] Web application organised under `apps/web`
- [x] Route, domain-module, shared-component and server-boundary directories established
- [x] Workspace configuration and application path aliases updated
- [x] Format, lint, type check, tests and build configured in GitHub Actions

**Stage 2: core database foundation — started, not complete.**

- [x] Provider-neutral PostgreSQL tenant foundation migration drafted and committed
- [x] School, user identity mapping, membership, role, permission and module entitlement tables defined
- [x] Tenant RLS policies added to school-owned foundation tables
- [x] Append-only audit event and transactional outbox/idempotency foundations added
- [x] Database architecture decision and security prerequisites documented
- [ ] Migration execution and tenant-isolation test pass in GitHub Actions
- [ ] Drizzle configuration and typed schema integration
- [x] Disposable-PostgreSQL migration and tenant-isolation test added to GitHub Actions (first run pending)
- [ ] Trusted server authentication/membership/permission transaction wrapper
- [ ] School onboarding transaction and initial owner role
- [ ] Auth and database hosting decisions
- [ ] Production backup, restore, monitoring and deployment controls

The migration is not yet verified against a running database. It does not create production credentials, select an auth provider or database host, or implement application authentication. Do not use it for real learner records until the Stage 2 security tests pass.

## Competitor repository audit

- [x] Captured complete recursive Git tree inventories for Gibbon v31.0.00 and Frappe Education develop (3,860 and 870 tracked files; both trees reported non-truncated)
- [x] Enumerated Gibbon's 28 functional module directories, 24 SQL-registered core modules and 240 SQL action records; enumerated Frappe Education DocType/report/workspace/API/web-form/patch areas
- [x] Inspected selected Gibbon attendance, Markbook and Planner source workflows
- [x] Inspected selected Frappe assessment tool, API and DocType source
- [ ] Exhaustive first-party file-by-file source/configuration review
- [x] Added first-pass feature coverage ledger mapping upstream domains, dependency boundaries, Rendo previews, gaps and build priorities (line-by-line source audit remains open)
- [ ] Licence, dependency and asset provenance review

See `docs/research/COMPETITOR_REPOSITORY_AUDIT.md` and `docs/research/COMPETITOR_FEATURE_COVERAGE.md`. The capability inventory is broad, but the audit is explicitly incomplete: tree inventory and feature mapping are not equivalent to reading every source file and test.

## Frontend preview

- [x] Role-aware frontend preview for platform administrator, school owner, headteacher, teacher, bursar, registrar, parent and student
- [x] Role-specific navigation, dashboard metrics, priorities and daily schedule
- [x] Responsive application shell with desktop-first layouts for administration workspaces and adaptive mobile layouts for teachers, parents and students
- [x] Searchable sample records, workspace navigation, role preview and quick-action menu
- [x] Desktop module workspaces with KPI summaries, section tabs, filters, record detail panels, demo forms and CSV export
- [x] Core module previews: school administration, students, admissions, staff/HR, academics, attendance, examinations, finance, communications, approvals, reports and settings
- [x] Additional module previews: library, transport, boarding and inventory/procurement
- [x] Parent and student portal views with role-appropriate sample records
- [x] Clear demo-data label; no live school records or backend writes are connected
- [x] Assessment marks-entry prototype uses shared domain validation, explicit scored/absent/exempt/missing states, keyboard Enter navigation, CSV template export and CSV import validation
- [ ] Operational modules remain previews until their backend workflows, permissions, audit, migrations and tests are implemented
