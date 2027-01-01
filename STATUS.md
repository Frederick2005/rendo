# Status

Last updated: 1 January 2027

## Current delivery plan

Phase 0 design PR #14 was approved and merged. Founder update (1 January 2027): consolidate Phase 1a, Phase 1b and the live demo-data UI integration into one review unit on PR #15 so Claude can audit one complete delivery. Do not open a separate Phase 1b PR. Stop after opening the consolidated PR for Claude audit and founder review. Never merge without founder approval.

- [x] Phase 0 design accepted and merged (PR #14).
- [ ] Consolidated Phase 1 delivery — PR [#15](https://github.com/Frederick2005/rendo/pull/15) remains open and unmerged. Phase 1a security, the live synthetic demo and Phase 1b modules/subscriptions/billing/support/export workflows are implemented in the same review unit. The PR remains open and unmerged for Claude's consolidated audit.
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
- [x] Supabase read-only demo API, RLS-limited to the synthetic schools; live school selector, dashboard counts, recent learners and paginated/searchable student directory use database responses rather than frontend sample records.
- [x] Anonymous direct writes remain denied; the Supabase security advisor returned zero lints after switching the demo read functions to invoker permissions and RLS.
- [x] Hosted security SQL test passed after final privilege changes; test transaction rolled back. Verification found zero test Auth users, invitations or school-creation requests remaining.
- [x] Supabase security advisor returned zero lints after Phase 1a and Phase 1b changes.
- [x] Authenticated direct table writes denied; direct permission/module catalog reads denied; platform admin/MFA/audit/identity tables have no direct authenticated SELECT.
- [x] Fresh local Supabase reset, all migrations and guarded 5,000-learner seed, Phase 1a/1b SQL security assertions, demo RPC checks, real PostgREST tenant-isolation and direct-write denial, and existing migration/tenant tests passed in [GitHub Actions run `53096275527`](https://github.com/Frederick2005/rendo/actions/runs/53096275527).
- [x] Application format, lint, build, TypeScript, unit, smoke, browser secret scan and production dependency audit passed in [GitHub Actions run `53096275527`](https://github.com/Frederick2005/rendo/actions/runs/53096275527).
- [ ] Real email/SMS delivery, real TOTP enrollment and full browser Auth flow remain unverified; no SMTP/SMS provider is configured.
- [x] Live demo UI reads five schools and 5,000 synthetic learner rows through server-side PostgREST using the publishable key only; module settings and the demo subscription summary also come from safe SECURITY INVOKER RPCs under anon RLS. No service-role key or database password is exposed. The public demo is read-only.
- [x] Phase 1b foundations: subscription plan entitlements, module dependency checks, billing invoices, idempotent Flutterwave checkout attempts, provider-side transaction verification, webhook signature validation, duplicate/replay protection, verified failure retries, support access grants, audited read-only support operations, full-export request/approval metadata, private export bucket and two-person platform-owner bootstrap. Flutterwave currently covers Rendo platform subscription billing only; school fee collection/direct-to-school settlement is not implemented by this payment flow.
- [x] Phase 1b school-owner workspaces are wired to database-backed server operations: Modules, Subscription & billing, Support access and Data exports. Public demo views fall back to safe database-backed read-only module/subscription summaries.
- [ ] Flutterwave test credentials, plan prices and production checkout are not configured. No real payments have been attempted. Mocked checkout/webhook unit tests pass; the demo/trial plans remain zero-priced.
- [ ] Export generation worker, signed-download delivery and retention cleanup remain to be completed.
- [ ] Platform-owner plan pricing/entitlement management UI remains to be completed.
- [ ] Claude independent audit and founder review pending. Do not merge.

## Open items restored from the 31 December review

These remain known gaps, not completed work:

1. **Local reproducibility:** run the pinned Supabase CLI from a clean database in GitHub Actions; verify all copied and forward migrations, the guarded seed and the adversarial security test.
2. **Auth provider integration:** configure/test email confirmation, phone verification and password recovery with the pinned Supabase Auth version. In particular, the phone-number password-recovery flow is not yet verified. SMS provider, sender ID, rate limits and production SMTP are not configured.
3. **Runtime credential provisioning:** provision the restricted `rendo_server_login` password and `SESSION_COOKIE_SECRET` only in the eventual server secret store. Never place them in GitHub, source code or browser environment.
4. **End-to-end Auth/MFA:** exercise email/phone signup, verification, password sign-in, recovery, TOTP enrollment of two authenticators, AAL2 sign-in and privileged commands against a disposable local Auth stack.
5. **Tenant-aware application writes:** the current public demo only reads synthetic data. A dedicated authenticated demo-owner sandbox is still needed to exercise writes against the five demo tenants without anonymous write access. Persistent student registration, editing, guardian links, ID-card issuance and other domain writes remain Phase 2 or later and must use authenticated, school-scoped server commands.
6. **Overlapping menus/navigation:** audit owner, headteacher, registrar and teacher navigation for duplicate/overlapping menu entries, inconsistent route ownership and role leakage. Hiding a menu item is not authorisation.
7. **Mobile QA:** responsive styles exist, but visual browser QA at phone, tablet and desktop viewports remains outstanding. Include loading, empty and error states in the acceptance checklist.

## Existing frontend preview coverage (historical snapshot: 30 December 2026)

The following preview components are no longer used by the live demo route. Their hardcoded sample rows and metrics are not rendered; modules without a connected database workflow now show an explicit unavailable/not-yet-connected state:

- Generic module workspaces: Students, Admissions, Staff, Academics, Attendance, Examinations, Finance, Communications, Reports, Inventory, Library, Transport, Boarding, Learning, Portals, Platform Operations and Settings.
- Dedicated Behaviour, Individual Needs, School Calendar and Facilities workspaces, with tabs, searchable sample lists, detail panels, create forms and in-session state.
- Teacher workspace: class groups/sample rosters, assignment drafts and publishing, weekly timetable and teaching resources. Attendance and marks have separate preview workflows.
- Student Information: directory/profile, guardian links and communication preferences, enrolment history, proposed class allocation, document review, progression and lifecycle-status preview.
- Student ID cards: template/card preview, school logo/name, learner academic year and print-sheet preview. Secure issuance, QR verification, persisted templates, real PDF output and live student data remain incomplete.
- Owner navigation exposes Approvals and Learning; registrar class-allocation navigation opens the student enrolment workflow.
- Shared module tables include labelled search/table controls, keyboard-operable detail buttons, modal labelling and horizontal mobile table scrolling.

Historical note: those components contain old fictional in-memory examples but are not rendered by the current demo workspace. The current dashboard and student directory are populated by live Supabase demo RPCs and are read-only. Visual QA at narrow phone, tablet and desktop sizes remains pending.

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

Phase 0 PR #14 is approved and merged. PR #15 remains open and unmerged. The temporary hosted project has applied all current forward migrations. The five-school/5,000-learner seed and hosted anon-role demo RPCs were verified; Supabase security advisor reports zero lints. GitHub Actions run `53096275527` passed all three jobs: original migration tests, fresh local Supabase migrations/seed plus Phase 1a/1b SQL security and real PostgREST tenant-isolation/write-denial tests, and application format/lint/build/type/unit/smoke/browser-secret/audit checks. Remaining gaps include real email/SMS delivery, the full phone/password/TOTP browser journey, authenticated demo mutations, Flutterwave test credentials/checkout, approved paid plan prices, export generation/download/retention, platform plan-pricing UI and deployment. The connected Vercel account currently has no Rendo project, so no live preview exists; a Vercel project and preview environment variables still need to be configured.