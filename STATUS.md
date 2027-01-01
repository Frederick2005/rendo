# Status

Last updated: 1 January 2027

## Current delivery plan

Phase 0 design PR #14 was approved and merged. Phase 1 is split into 1a and 1b. Every implementation unit is a separate PR from latest `main`; stop after opening it for Claude audit and founder review. Never merge without founder approval.

- [x] Phase 0 design accepted and merged (PR #14).
- [ ] Phase 1a secure foundation — PR [#15](https://github.com/Frederick2005/rendo/pull/15) is open on `phase-1a/supabase-auth-security`; awaiting CI and Claude audit.
- [ ] Phase 1b platform operations — deferred: module switches, subscriptions/entitlements, support-access grants and full-export request/approval.
- [ ] Phase 2 persistent student registration/search/ID cards — student CRUD and ID-card workflows remain deferred; the five-school synthetic seed was moved into 1a by founder request.
- [ ] Phase 3 staff and academic setup.
- [ ] Phase 4 attendance including offline capture.
- [ ] Phase 5 marks approval and report cards.
- [ ] Phase 6 fees, receipts and immutable double-entry ledger.

## Phase 1a implementation evidence (1 January 2027)

- [x] Supabase CLI configuration and copies of original migrations 0001–0005; original `db/migrations` files remain unchanged.
- [x] Forward migrations 0006–0014 for Auth profile linkage, private roles, helper allow-list, server-only command functions, invitation/approval workflows, MFA attestation and narrowed function-owner grants.
- [x] Email/phone password sign-in, signup/verification, password recovery, encrypted HttpOnly session cookie, TOTP enrollment/challenge/verification UI and server command endpoints authored.
- [x] Five fictional Ugandan schools seeded: 500, 750, 1,000, 1,250 and 1,500 learners (5,000 total).
- [x] Hosted security SQL test passed after final privilege changes; test transaction rolled back. Verification found zero test Auth users, invitations or school-creation requests remaining.
- [x] Supabase security advisor returned zero lints.
- [x] Authenticated direct table writes denied; direct permission/module catalog reads denied; platform admin/MFA/audit/identity tables have no direct authenticated SELECT.
- [ ] Fresh local `supabase db reset`, SQL security assertions and real PostgREST Data API tenant-isolation test must pass in CI.
- [ ] Application format/lint/build/typecheck/unit/smoke checks and browser bundle secret scan must pass in CI.
- [ ] Real email/SMS delivery, real TOTP enrollment and full browser Auth flow remain unverified; no SMTP/SMS provider is configured.
- [ ] Server DB login password and `SESSION_COOKIE_SECRET` have not been provisioned. No web-app database connection has been attempted.
- [ ] Claude independent audit and founder review pending. Do not merge.

## Open items restored from the 31 December review

These remain known gaps, not completed work:

1. **Local reproducibility:** run the pinned Supabase CLI from a clean database in GitHub Actions; verify all copied and forward migrations, the guarded seed and the adversarial security test.
2. **Auth provider integration:** configure/test email confirmation, phone verification and password recovery with the pinned Supabase Auth version. In particular, the phone-number password-recovery flow is not yet verified. SMS provider, sender ID, rate limits and production SMTP are not configured.
3. **Runtime credential provisioning:** provision the restricted `rendo_server_login` password and `SESSION_COOKIE_SECRET` only in the eventual server secret store. Never place them in GitHub, source code or browser environment.
4. **End-to-end Auth/MFA:** exercise email/phone signup, verification, password sign-in, recovery, TOTP enrollment of two authenticators, AAL2 sign-in and privileged commands against a disposable local Auth stack.
5. **Tenant-aware application reads:** database RLS and command operations are implemented, but persistent student registration/search/detail and other domain read/write services remain Phase 2 or later.
6. **Overlapping menus/navigation:** audit owner, headteacher, registrar and teacher navigation for duplicate/overlapping menu entries, inconsistent route ownership and role leakage. Hiding a menu item is not authorisation.
7. **Mobile QA:** responsive styles exist, but visual browser QA at phone, tablet and desktop viewports remains outstanding. Include loading, empty and error states in the acceptance checklist.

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

The existing application screens remain previews unless explicitly connected to a verified server operation. Original SQL migrations 0001–0005 are provider-neutral PostgreSQL and remain unchanged; Supabase forward migrations establish the Auth-verified identity, active membership and permission model. The current server adapter uses transaction-local verified JWT claims because the restricted function-owner role has no `auth` schema access. The temporary hosted project contains only synthetic demo records.

Existing domain modules, student ID allocation, academic structure and tenant tests are documented in the historical implementation docs. Their presence does not mean a complete production workflow is implemented. One temporary hosted Supabase project is explicitly authorised for fake-data integration testing only; see `docs/PHASE_1A_HOSTED_TEST_AUTHORIZATION.md`. No production hosted project, paid add-on or real school data is authorised.

## Verification

Phase 0 PR #14 is approved and merged. Phase 1a PR #15 is open and unmerged for Claude and founder review. Hosted Phase 1a SQL security tests passed and the Supabase security advisor reports zero lints. GitHub Actions run `53059666976` passed all three jobs: legacy migration tests, fresh local Supabase migrations/seed plus SQL security and real PostgREST Data API tenant-isolation tests, and application format/lint/build/browser-secret scan/typecheck/unit/smoke/audit checks. Remaining verification gaps are real email/SMS delivery, the full phone/password/TOTP browser journey, production server-secret provisioning and production deployment.