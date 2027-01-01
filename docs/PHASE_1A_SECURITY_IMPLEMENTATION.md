# Phase 1a security implementation

**Status:** Implementation and fresh local CI pass; awaiting independent Claude audit and founder review. This document records what has actually been implemented and tested. It is not a production-readiness declaration.

## Founder-authorized scope

On 1 January 2027 the founder authorised:
- The single temporary hosted Supabase project documented in `PHASE_1A_HOSTED_TEST_AUTHORIZATION.md` for fake-data integration tests, overriding the earlier local-only restriction for this project only.
- Moving the five-school synthetic seed forward from Phase 2 into Phase 1a.

The founder later expanded PR #15 to include Phase 1b module switches, subscriptions/entitlement enforcement, platform subscription billing, support-access grants and export request/approval metadata. The export-generation worker/download/retention pipeline and platform-owner plan-pricing UI remain outstanding and are part of the single Claude handoff.

## Database migrations

- The original `db/migrations/0001`–`0005` files remain unchanged. Their five Supabase CLI copies were compared against the originals and are byte-for-byte identical.
- Forward migrations through `20270101046100` add the Auth/security boundary, Phase 1b module/subscription/payment/support/export foundations and subsequent privilege corrections. Original `db/migrations/0001`–`0005` remain unchanged. Later corrections are forward-only migrations.
- Do not edit an applied migration. Make later corrections in a new forward migration.
- `app_private` is not exposed in PostgREST.
- Every exposed public table has RLS. Authenticated users have no direct table writes.
- `authenticated` can execute only the six approved RLS helpers: `current_rendo_user_id()`, `requested_school_id()`, `is_active_member(uuid)`, `has_school_permission(uuid,text)`, `has_module(uuid,text)` and `requires_aal2()`.
- `rendo_runtime` can execute only Phase 1a command functions. It has no direct table privileges.
- `rendo_server_login` is LOGIN, NOINHERIT and NOBYPASSRLS; it can assume `rendo_runtime` inside a transaction. No password is committed or stored in migrations.
- `rendo_function_owner` and `rendo_auth_trigger_owner` are NOLOGIN and NOBYPASSRLS. The function owner is not a table owner and its table write grants are limited to the Phase 1a command/trigger tables.
- Permission and module catalogs are server-only. Authenticated clients cannot directly read them.
- Profile creation inserts only the Auth user ID. Auth metadata never grants roles, memberships or platform administration.
- Platform administrators are bootstrapped out-of-band with three distinct Auth identities (target, creator and approver); database constraints reject self-approval. Follow [the two-person bootstrap runbook](runbooks/PLATFORM_ADMIN_BOOTSTRAP.md). No signup or client command can self-assign platform admin.
- Phone invitations use a one-time token shared out-of-band by the inviter. Rendo does not send invitation SMS. Acceptance requires a signed-in account with a freshly verified exact phone match.
- Invitation secrets are stored only as SHA-256 hashes; acceptance is one-time and replay attempts fail.
- Identity, medical and safeguarding tables are not introduced in Phase 1a. When introduced, they must have no direct authenticated SELECT grants or policies; access must be through audited server functions. Platform support reads follow the same rule.

## Auth and server boundary

- Sign-in uses email or E.164 phone plus password, following decision D-016.
- New Auth accounts receive only a minimal `public.users` profile. They gain no school access until verified membership is created through invitation acceptance or school approval.
- School approval creates school settings, five initial roles and permissions, the owner's membership, audit events and an outbox event. It initializes module-state defaults (core enabled, non-core disabled). Phase 1b adds the server-only module-switch command and attaches a trial subscription to newly approved non-demo schools; no module-switch UI or paid entitlement is assumed for the public demo.
- Email confirmation, phone verification and password recovery use Supabase Auth one-time codes. Sign-in and password-reset responses do not reveal whether an account exists.
- Passwords are handled only by Supabase Auth; Rendo does not store password hashes.
- Sessions are encrypted with AES-256-GCM and held in HttpOnly, SameSite=Lax cookies. Production uses the `__Host-` cookie prefix and Secure.
- The server verifies the access token against Supabase Auth before any database operation.
- The server passes only the verified subject, assurance level and verified contact values into transaction-local PostgreSQL settings. It never uses `user_metadata` for authorization.
- Because the restricted function owner has no `auth` schema access, `app_private.current_auth_uid()` reads only the verified transaction-local JWT subject setting. The trusted server is the only component that sets it.
- Every command runs in an explicit transaction, sets `SET LOCAL ROLE rendo_runtime`, applies transaction-local identity/contact/school settings, and uses parameterized SQL against private functions.
- Browser route modules dynamically import server handlers. PostgreSQL driver, Auth verification and private command code stay in `.server.ts` modules.
- The browser receives no database URL, server-login password, service-role key or secret key.
- Two verified TOTP factors are required for privileged roles. The server obtains the factor list from the authenticated user's Supabase Auth session and records a short-lived database attestation. Supabase recovery codes are not supported and no factor-removal endpoint is exposed; additional factor enrollment requires AAL2 once a factor exists. Follow [the MFA recovery runbook](runbooks/MFA_RECOVERY.md) if both authenticators are lost.

## Five synthetic schools

The guarded `supabase/seed.sql` refuses to run if any school already exists. It creates five fictional Ugandan schools, each with a 2027 academic year, three terms, P1–P7 and S1–S6 class levels/classes, synthetic learners and one active enrolment per learner.

| Fictional school | District | Students |
|---|---|---:|
| Rendo Demo: Lakeview Academy | Jinja | 500 |
| Rendo Demo: Greenhill School | Wakiso | 750 |
| Rendo Demo: Bright Future College | Mbarara | 1,000 |
| Rendo Demo: Kigezi Valley School | Kabale | 1,250 |
| Rendo Demo: Sunrise Comprehensive | Gulu | 1,500 |
| **Total** | | **5,000** |

These are synthetic records only. A hosted query verified unique student numbers and admission numbers within every school, and exactly one enrolment for each of the 5,000 learners. No real student, guardian, staff, medical, safeguarding or financial data is included. The seed creates no real Auth users or school staff accounts.

## Live synthetic demo data connection (1 January 2027)

The founder requested that the five seeded demo schools be visible from the application rather than duplicated in frontend constants.

- Added read-only PostgREST RPCs `public.rendo_demo_schools()` and `public.rendo_demo_students(uuid,text,integer,integer)`.
- The RPCs are `SECURITY INVOKER`; they do not use public `SECURITY DEFINER` functions. The Supabase security advisor reports zero lints after this change.
- Anonymous SELECT grants are limited by RLS policies to active schools with the guarded `rendo-demo-` slug prefix. The grants cover only the explicit `schools.district/is_demo` metadata, academic structure and synthetic student/enrolment rows needed by the demo. Private `school_settings` JSON is not readable by anon. Anonymous INSERT/UPDATE/DELETE remain unavailable; membership, identity, finance and other sensitive tables are not exposed.
- The public demo functions return only non-sensitive synthetic learner fields and enforce school ID validation, pagination caps and search-length limits.
- The web server calls these RPCs using only the publishable key. No service-role or database credential is sent to the browser.
- The workspace school selector, dashboard totals, latest learner list and paginated student directory are now populated from Supabase. Search runs against the database.
- Modules without persisted database workflows no longer show their old in-memory sample rows or invented metrics; they show an explicit not-yet-connected state instead.
- The public demo is read-only. Creating or editing learners still requires a real authenticated school membership and a separately tested server command; no anonymous write shortcut was added. A dedicated authenticated demo-owner sandbox is still needed before a visitor can exercise write workflows against the five demo tenants.

Hosted verification: the demo school RPC returned five schools and 5,000 learners; the student RPC returned a 25-row page; anonymous direct table reads were RLS-limited to the synthetic demo records; anonymous write privileges remained absent; and the security advisor returned zero lints. Fresh local CI passed in run `53096275527`, including migrations/seed, SQL security assertions, live demo RPC checks and real PostgREST tenant-isolation/write-denial requests.

## Reproducible local test

Requires Docker and the Supabase CLI version pinned in CI.

```bash
supabase start
supabase db reset
psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" \
  --set ON_ERROR_STOP=1 \
  --file supabase/tests/phase_1a_security.sql
bash supabase/tests/phase_1a_data_api.sh
supabase stop --no-backup
```

The CI workflow runs both the SQL security assertions and the real local PostgREST Data API test against a fresh local Supabase stack. The existing PostgreSQL 16 job for original migrations/tests remains in place.

## Hosted test evidence captured

Temporary project: `Rendo Test`, reference `ckodywcfxyoubdqtdhmt`, region `eu-west-1`. Creation-time project cost quote was $0/month. It is not production and contains only the five synthetic demo schools.

Verified on the hosted project:
- All forward migrations through `20270101046100` applied to the temporary hosted test project; the fresh local Supabase reset applies the same migration files and guarded seed.
- `supabase/tests/phase_1a_security.sql` executed successfully after final privilege tightening.
- The hosted SQL assertions cover cross-school reads and command attempts, direct table privilege denial, wrong-role and signed-out database-role access, restricted helper/command execution, Auth metadata privilege forgery, two-factor/MFA gates, invitation phone matching, replay rejection, school request/approval and owner membership creation.
- The separate `supabase/tests/phase_1a_data_api.sh` test exercises actual local PostgREST HTTP requests using disposable local Auth users. It passed in GitHub Actions run `53096275527`: positive School A/School B reads, cross-school read denial, own/foreign-school write denial, wrong-role permission-catalog denial, and anonymous direct reads restricted to the five synthetic demo tenants.
- Post-test counts: 5 schools, 5,000 students; zero test Auth users, invitations or school-creation requests remained because the security test runs in a rollback transaction.
- Supabase security advisor returned zero lints.

Not yet verified:
- Real email/SMS delivery, the phone-password recovery path and the full password/phone-verification/TOTP browser journey. No SMTP/SMS provider has been configured for the temporary project.
- Runtime database connection from the web app. The `rendo_server_login` password and `SESSION_COOKIE_SECRET` must be provisioned only in the eventual server secret store; neither has been committed or exposed.
- Flutterwave test-mode checkout against provider credentials; unit tests mock the provider. No live key or real payment has been used.
- Authenticated demo-owner editing workflows; the public demo remains read-only until a safe sandbox identity is implemented.
- No Vercel project is currently connected in the linked Vercel account, so this branch has no live preview deployment. A preview project still needs to be created/linked and configured with server-side `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`; never add a service-role key to the browser.
- Production deployment and live user onboarding.

## Review gates

Claude must independently audit migration correctness, role grants, RLS, SECURITY DEFINER search paths, Auth verification, cookie/CSRF behavior, MFA factor attestation, invitation binding/replay, tenant isolation, synthetic seed safety and browser bundle contents. Record every test run and every unverified item in the PR. Do not merge the PR.
