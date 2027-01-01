> **Research evidence only.** This file records observed upstream product behaviour and source paths; it is not Rendo architecture or implementation authority. Follow `CLAUDE.md`, `AGENTS.md`, `docs/ARCHITECTURE.md`, `docs/ROADMAP.md` and the current decisions in `docs/DECISIONS.md` for Rendo's stack, security model and phase scope. Older references to Drizzle, legacy branches or previous phase plans are historical and superseded. Do not copy upstream code, schemas, text, assets or distinctive UI; obtain a separate licence review before any reuse.

# Competitor repository audit inventory

**Purpose:** maintain a verifiable, file-level audit of the upstream product implementations used as Rendo research references. This is not a claim that every file has already been manually reviewed.

## Audited repository snapshots

| Project | Repository | Ref inspected | Tree SHA | Tracked files | Directories |
|---|---|---|---|---:|---:|
| Gibbon | https://github.com/GibbonEdu/core | `v31.0.00` | `e4152124becf3119a0bfa45cf6a11cfce97784b8` | 3,860 | 430 |
| Frappe Education | https://github.com/frappe/education | `develop` | `ea7270bd02d68fca8329cb5afe609747dc942edb` | 870 | 181 |

The Git tree API reported `truncated=false` for both snapshots. Counts include tracked text and binary files. Submodules are separate repositories and are not included in the parent tree's file count. Re-run the inventory against a pinned commit before treating it as a release baseline.

## Gibbon repository map

The Gibbon v31 tree contains 28 functional module directories (the `modules/` root also contains a `.gitignore` entry). The SQL seed registers 24 core modules and 240 action records. File counts below are tracked files directly beneath each module tree (including nested paths):

| Module | Files |
|---|---:|
| Reports | 254 |
| School Admin | 168 |
| Staff | 165 |
| System Admin | 141 |
| User Admin | 99 |
| Timetable Admin | 97 |
| Students | 91 |
| Finance | 89 |
| Planner | 88 |
| Activities | 78 |
| Messenger | 59 |
| Admissions | 55 |
| Library | 46 |
| Data Updater | 42 |
| Markbook | 40 |
| Attendance | 36 |
| Calendar | 36 |
| Individual Needs | 31 |
| Timetable | 31 |
| Formal Assessment | 25 |
| Rubrics | 22 |
| Student Alerts | 17 |
| Behaviour | 16 |
| Departments | 13 |
| Crowd Assessment | 8 |
| Tracking | 6 |
| Form Groups | 5 |
| User | 3 |

Other significant areas include `cli/` scheduled/background jobs, `tests/`, `src/` shared application code, `resources/`, `themes/`, `lib/`, the base SQL schema, demo SQL data, and the changelog. The repository also contains bundled libraries, compiled/minified assets, translations as a submodule and binary resources; those are inventoried separately from product logic.

## Frappe Education repository map

**Licence verification:** the upstream repository's root `license.txt` identifies the licence as **GNU GPL V3**; `education/hooks.py` also declares `app_license = "GNU GPL V3"`. This is the repository's own licence wording. Do not normalise the quoted declaration to a different SPDX string when reporting what the file says. The repository README describes Education as an app built on Frappe Framework and ERPNext; the app's `required_apps = ["erpnext"]` declaration is a dependency fact, not a different licence for this repository. This is a documentation-level licence identification, not legal advice or permission to reuse code.

See also `docs/research/COMPETITOR_FEATURE_COVERAGE.md` for the feature-by-feature capability inventory, Rendo coverage mapping, priorities and explicit audit completion criteria.

The Frappe Education tree includes:

- `education/education/doctype/`: DocType models, schemas, controllers, client scripts and tests.
- `education/education/report/`: report implementations.
- `education/education/api/` and `education/education/api.py`: application APIs and permission/session helpers.
- `education/education/print_format/`: document output formats.
- `education/education/web_form/`: public-facing forms.
- `education/education/workspace/` and `workspace_sidebar/`: Desk workspace configuration.
- `education/education/patches/`: versioned data/schema upgrade patches.
- `education/education/templates/` and `www/`: portal and page templates.
- `education/public/` and root `frontend/`: browser assets and frontend implementation.
- `education/hooks.py`, `install.py`, `billing.py`, `overrides/`: framework integration, installation and payment-related customisation.

The DocType tree includes academic plans/terms/years, admissions and applicant records, assessment plans/results/tools, courses and enrolments, fee categories/plans/schedules/structures, grading scales/templates, guardians, hostels/allocations, student records/attendance/leave/promotion, subjects/schedules, skills and facilities. It also contains reports for attendance, assessment status/statistics, gradebooks, hostel occupancy, fee collection and guardian contacts.

## File-level review method and status

A complete functional audit must inspect, not merely count, the relevant files in these groups:

1. Product metadata, licence, README, install/upgrade and dependency manifests.
2. Every first-party module/DocType definition and controller.
3. Every server endpoint, permission check, validation path and background job.
4. Every client script, form/list view, workspace and portal flow.
5. Every report, export, print format, notification and integration.
6. Every schema migration/patch, test, fixture and seed.
7. Security boundaries, tenancy assumptions, audit behaviour and failure/retry semantics.

For each capability, the feature ledger must distinguish: implemented in upstream source; documented only; dependent on ERPNext/Frappe or external services; edition/licence restriction; and Rendo decision (adopt, improve, defer, reject). A menu label or DocType alone is not proof of a complete workflow.

### Source files already inspected in depth

Gibbon:
- `modules/Markbook/src/MarkbookView.php`
- `modules/Markbook/markbook_edit_addMultiProcess.php`
- `modules/Planner/planner_addAutoSave.php`
- `modules/Attendance/attendance_take_byFormGroupProcess.php`

Frappe Education:
- Assessment Result Tool client script and DocType schema.
- `education/education/api.py`
- Admission API and permission-related code paths reviewed during source exploration.

### Important implementation observations

- Gibbon attendance checks the acting user's form-group permissions and school calendar constraints before processing a register; it records register-taker and timestamp information.
- Gibbon Markbook supports assessment columns, weighting, attainment/effort, rubrics/comments, grouping and student/parent visibility controls.
- Gibbon Planner has an autosave path; its workflow must be assessed with the corresponding UI and persistence code, not treated as a standalone feature.
- Frappe's Assessment Result Tool uses a roster-oriented keyboard workflow, draft result writes and a separate submission path. Rendo should validate malformed values explicitly and make class-level submission transaction-safe and auditable rather than allowing partial learner submissions.
- Frappe Education is built on Frappe Framework/ERPNext conventions. Its UI should not be simplistically labelled as a Vue application; Vue is used in parts of the frontend, while Desk forms and client scripts use Frappe's own conventions.

## Current audit status

- [x] Full recursive Git tree inventory captured for both pinned branch snapshots.
- [x] Functional module/DocType/report areas enumerated.
- [x] Selected high-value workflows inspected at source level.
- [ ] Exhaustive file-by-file review of all first-party source and configuration files.
- [ ] Complete feature ledger with source path and workflow evidence for every capability.
- [ ] Licence/dependency/asset provenance review for any proposed reuse.
- [ ] Rendo acceptance tests mapped to every adopted feature.

Do not mark this audit complete until the remaining boxes have evidence and the feature ledger is reviewed. The implementation must be original Rendo code; upstream source, schemas, branding and assets are not copied.
