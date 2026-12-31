# Status

Last updated: 1 January 2027

## Current delivery plan

Phase 0 is documentation-only. Every implementation phase is a separate PR from latest `main`; stop after opening it for Claude audit and founder review. Never merge without founder approval.

- [x] Phase 0 Supabase design drafted; PR #14 remains open and not approved for merge.
- [ ] Phase 0 accepted after all Claude review findings are resolved.
- [ ] Phase 1 secure foundation and sign-in.
- [ ] Phase 2 persistent student registration/search/ID card and guarded five-school synthetic seed.
- [ ] Phase 3 staff and academic setup.
- [ ] Phase 4 attendance including offline capture.
- [ ] Phase 5 marks approval and report cards.
- [ ] Phase 6 fees, receipts and immutable double-entry ledger.

## Open items restored from the 31 December review

These are known design/foundation gaps, not completed work:

1. **No least-privilege runtime role migration:** the existing database migrations do not create/provision a dedicated runtime role with only the required execute privileges. Phase 1 must create the no-login function-owner/runtime role structure, provision a server-only login credential outside committed SQL, and prove that the runtime cannot bypass RLS or access tables outside approved operations.
2. **Account creation and sign-in lookup path:** the 31 December review found the Auth-to-`public.users` row creation path and email-or-phone sign-in lookup unspecified. This PR now specifies the Auth trigger that creates the minimal profile row, direct Supabase Auth email/phone password sign-in without a public account-enumeration endpoint, and verified-email invitation binding in `docs/design/SUPABASE_DESIGN.md`. Phase 1 still must implement and test the trigger, verification, duplicate/replay handling and uniform error/rate-limit behaviour.
3. **Overlapping menus/navigation:** audit the owner, headteacher, registrar and teacher navigation for duplicate/overlapping menu entries, inconsistent route ownership and role leakage. Define one canonical route/menu source and test every role's navigation; hiding a menu item is not authorisation.
4. **Frontend persistence boundary:** all current module screens are previews unless individually verified as database-backed. Do not describe temporary React state as a complete workflow.
5. **Mobile QA:** responsive styles exist, but visual browser QA at phone, tablet and desktop viewports remains outstanding. Include loading, empty and error states in the acceptance checklist.

## Existing frontend preview coverage (historical snapshot: 30 December 2026)

The following are interactive previews and must not be mistaken for persisted production workflows:

- Generic module workspaces: Students, Admissions, Staff, Academics, Attendance, Examinations, Finance, Communications, Reports, Inventory, Library, Transport, Boarding, Learning, Portals, Platform Operations and Settings.
- Dedicated Behaviour, Individual Needs, School Calendar and Facilities workspaces, with tabs, searchable sample lists, detail panels, create forms and in-session state.
- Teacher workspace: class groups/sample rosters, assignment drafts and publishing, weekly timetable and teaching resources. Attendance and marks have separate preview workflows.
- Student Information: directory/profile, guardian links and communication preferences, enrolment history, proposed class allocation, document review, progression and lifecycle-status preview.
- Student ID cards: template/card preview, school logo/name, learner academic year and print-sheet preview. Secure issuance, QR verification, persisted templates, real PDF output and live student data remain incomplete.
- Owner navigation exposes Approvals and Learning; registrar class-allocation navigation opens the student enrolment workflow.
- Shared module tables include labelled search/table controls, keyboard-operable detail buttons, modal labelling and horizontal mobile table scrolling.

All preview data is fictional and in-memory. No authentication, persistence, tenant authorisation or live server operations are implied. The responsive CSS was improved, but visual QA at narrow phone, tablet and desktop sizes was still pending at this snapshot.

## Competitor audit checklist

Research documents are a feature-discovery aid, not permission to reuse source. No competitor source code, SQL, wording, UI or assets may be copied.

- [x] Pin reviewed repositories/branches and record repository inventory for Gibbon and Frappe Education.
- [x] Produce initial feature coverage and selected workflow/test review.
- [x] Correct Frappe Education licence description: root `license.txt` says `License: GNU GPL V3`.
- [ ] Finish traceability from each first-release requirement to independently authored Rendo entities, permissions, operations and tests.
- [ ] Review remaining modules and edge cases from the feature descriptions already in Rendo docs, without opening competitor source while writing Rendo code.
- [ ] Complete extension/ecosystem and dependency/licence inventory where relevant; obtain legal advice before any reuse (current policy is independent implementation).
- [ ] Mark all old branch, PR and CI snapshots as historical; verify live GitHub state before claiming checks passed.
- [ ] Confirm every feature comparison distinguishes upstream core, dependency-provided capability and paid/optional extension; do not conflate repository file counts, registered modules and action counts.
- [ ] Keep a gap register with Rendo implementation phase, security boundary, acceptance test and explicit out-of-scope decision.

## Historical implementation baseline

The existing application and database work is a preview/foundation, not a production ERP. The web screens still use temporary sample data and do not have live school persistence or authentication. Existing SQL migrations 0001–0005 are provider-neutral PostgreSQL and use custom `app.current_school_id` / `app.current_user_id` session settings; they are not safe to expose directly to Supabase browser clients. Phase 1 must preserve their meaning and add forward migrations to establish the Supabase Auth UID + active membership + permission model.

Existing domain modules, student ID allocation, academic structure and tenant tests are documented in the historical implementation docs. Their presence does not mean a complete production workflow is implemented. No hosted Supabase project is to be created or changed during the current phases.

## Verification

The Phase 0 PR is documentation-only. No application build, database migration, Supabase local stack, or test command has been run for the documentation changes. GitHub Actions results must be checked after each push. Do not describe Phase 0 as accepted until Claude/founder review.