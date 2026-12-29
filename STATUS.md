# Status

Last updated: 29 December 2026

**Stage 1: repository and application foundation.**

- [x] Requirements and starter documents reviewed
- [x] Product, architecture, security and delivery documents assembled
- [x] TanStack Start application scaffold created
- [x] Web application organised under `apps/web`
- [x] Route, domain-module, shared-component and server-boundary directories established
- [x] Workspace configuration and application path aliases updated
- [x] Format, lint, type check, tests and build configured in GitHub Actions

**Next:** Verify the reorganised application with the full CI pipeline, then begin Stage 2: database foundations, school separation and their security tests.

The directory skeleton is intentional. Empty modules are not implemented features; build each module only when its implementation stage begins. No real learner or school data is stored in the application.

## Frontend preview

- [x] Role-aware frontend preview for platform administrator, school owner, headteacher, teacher, bursar, registrar, parent and student
- [x] Role-specific navigation, dashboard metrics, priorities and daily schedule
- [x] Responsive application shell with desktop-first layouts for administration workspaces and adaptive mobile layouts for teachers, parents and students
- [x] Searchable sample records, workspace navigation, role preview and quick-action menu
- [x] Clear demo-data label; no live school records or backend writes are connected
- [ ] Authentication, real permission enforcement, database-backed data and operational workflows remain future implementation work
