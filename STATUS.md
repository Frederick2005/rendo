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

**Next:** Verify the reorganised application with the full CI pipeline, then begin Stage 2: database foundations, school separation and their security tests.

The current module interfaces are frontend-only previews using synthetic sample records. The marks-entry slice now exercises real domain validation in the browser, but remains an in-memory demonstration: it does not persist official results, authenticate users, enforce server permissions or provide tenant isolation. No real learner or school data is stored in the application.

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
- [ ] Authentication, real permission enforcement, database-backed data and operational workflows remain future implementation work
