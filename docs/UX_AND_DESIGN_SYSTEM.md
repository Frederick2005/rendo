# UX and design system

Create a modern, trustworthy and calm interface—not a crowded legacy admin system. It must work for busy staff with limited training.

## Responsive design direction

- Use desktop-first layouts for the main school administration workspaces: platform administrator, school owner, headteacher, bursar and registrar. These users need information-dense dashboards, persistent navigation, wide data tables, filters and multi-column operational views.
- Use adaptive layouts for teachers: desktop is the full planning and marks-entry workspace; mobile remains efficient for classroom attendance and quick updates.
- Keep parent and student portals mobile-friendly while providing complete desktop layouts for families and learners who use laptops.
- At desktop widths, use a persistent left navigation rail, a full-width top bar, clear page hierarchy, four-column KPI rows where space permits, and a main-content plus contextual-rail dashboard layout.
- Never simply stretch a phone screen. Recompose content for desktop: expose useful secondary information, table columns, filters, charts and contextual actions.
- At tablet widths, preserve key navigation and allow dashboard grids to reduce columns without causing horizontal overflow.
- At phone widths, collapse navigation into an accessible drawer, stack content, and keep essential actions reachable.

## Product-wide standards

- Fast on low-cost Android devices and weak networks.
- Task-oriented navigation: Overview, Students, Academics, Attendance, Exams & Reports, Fees & Finance, Staff, Reports, Settings.
- Plain language and familiar school terminology.
- Tables need search, filters, pagination and useful empty states.
- Forms need sensible defaults, clear validation and save feedback.
- Destructive actions explain consequences and require confirmation.
- Do not rely on colour alone for status; support contrast, keyboard use, labels and focus.
- Every async operation has loading, success and error states; never expose stack traces.
- Use server pagination; do not load an entire school roster into the browser.
- Guided onboarding: school details, academic calendar, classes/streams/subjects, staff/roles, student import, fees, training/readiness.
- Save onboarding progress and allow return.
- Hide inaccessible navigation for clarity, but never treat UI hiding as authorization.
- Brand: Rendo / Mathyra Technologies Ltd; premium, minimal technology identity, not forced education/math motifs.

## Module workspace preview patterns

- Domain workspaces use a consistent page header, role-aware context, KPI summary row, section tabs, searchable/filterable record table, pagination, record detail panel and contextual guidance.
- Create forms use domain-specific fields and clear preview-only messaging. Demo submissions must never imply that official school records were saved.
- CSV exports from the preview contain synthetic records only. Production exports must be permission-checked, tenant-scoped, audited and designed for large datasets.
- Core module interfaces cover school configuration, admissions, student information, staff/HR, academic structure, attendance, examinations, finance, communications, approvals, reporting and settings. Additional previews cover library, transport, boarding and inventory/procurement.
- Parent and student experiences should expose only their own linked records after real identity and relationship permissions are implemented. Preview role switching is a design-review aid, not an authorization mechanism.
- Keep finance status labels explicit: a pending provider claim is not a verified payment. The preview must not imply Rendo holds or settles school funds.
