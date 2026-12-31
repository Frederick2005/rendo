# Supabase design

## Phase 1a implementation addendum (1 January 2027)

This implementation addendum supersedes conflicting proposal wording later in this document.

- Phase 1 is split into **1a secure foundation** and **1b platform operations**. Phase 1b items (module switches, subscription/entitlement enforcement, support-access grants and full-export request/approval workflows) are deferred and must not enter the 1a PR.
- The founder explicitly moved the guarded five-school synthetic Ugandan seed (500–1,500 fictional learners per school; 5,000 total) from Phase 2 into 1a. Persistent student CRUD, document workflows and ID-card issuance remain Phase 2.
- The founder explicitly authorised one temporary hosted Supabase project for fake-data integration tests. Local Supabase and GitHub Actions remain mandatory. The temporary project is not production; no paid add-ons or real school/user data are allowed. See `docs/PHASE_1A_HOSTED_TEST_AUTHORIZATION.md`.
- Sign-in follows D-016: email or E.164 phone plus password. Email confirmation, phone verification and password recovery use Supabase Auth one-time codes. New Auth users receive only a minimal profile; signup cannot create a school membership or platform administrator.
- The web server verifies the Supabase access token with Auth before database operations. It stores access/refresh tokens in an AES-256-GCM encrypted HttpOnly, SameSite cookie. Browser JavaScript receives no bearer token or database credentials.
- The server connects with `rendo_server_login`, starts an explicit transaction, uses `SET LOCAL ROLE rendo_runtime`, and sets transaction-local subject/AAL/verified-contact/school settings from the Auth-verified user. It calls only parameterized `app_private` command functions. The runtime has no direct table privileges and no `USAGE` on the `auth` schema.
- The restricted function-owner role has no `auth` schema access. Accordingly, `app_private.current_auth_uid()` reads only the transaction-local JWT subject populated by the trusted server. This preserves D-020; it is not a client-controlled identity source and never uses `user_metadata`.
- `authenticated` may execute only the six documented RLS helpers. Permission and module catalogues are server-only. Sensitive identity, medical and safeguarding tables (not created in 1a) and platform support-read surfaces must have no direct authenticated SELECT grants or policies; reads must use audited server functions.
- The function-owner role is NOLOGIN/NOBYPASSRLS, does not own tenant tables, and receives only the minimum Phase 1a table grants. The server-login role is LOGIN/NOINHERIT/NOBYPASSRLS and has no direct table grants.
- Two verified TOTP factors and AAL2 are required for privileged platform/school operations. Supabase recovery codes are not supported by this implementation; users must keep both authenticators available.

See `docs/PHASE_1A_SECURITY_IMPLEMENTATION.md` for migration inventory, local commands, seed details and the exact hosted test evidence/unverified items.

---

# Supabase design — first release

**Status:** Phase 0 design proposal for founder and Claude review. No schema or application code is changed by this document.  
**Backend decision:** Supabase: PostgreSQL, Auth, private Storage, and narrowly scoped server-only operations.  
**Product scope:** Uganda-first, nursery, primary P1–P7 and secondary S1–S6.  
**Release boundary:** school setup, students, admissions, staff, academic structure/classes, attendance, marks/report cards and fees. Timetables, parent portal and parent messaging are explicitly excluded.

## 1. Architecture and trust boundaries

Rendo remains a TypeScript strict modular monolith using React, TanStack Start/Router, Vite, Tailwind, shadcn/ui and pnpm workspaces. Supabase is the backend platform, not a reason to split the application into services.

- **Postgres** is the source of truth for school, identity linkage, membership, permission, academic, learner, attendance, assessment and finance records.
- **Supabase Auth** owns credentials, password verification, email/phone verification, sessions and MFA factors. Rendo does not store password hashes.
- **Supabase Storage** holds private school files. The database stores object metadata and ownership, never public file URLs.
- **TanStack Start server functions / server routes** are the application command boundary. They validate input, authenticate the session, resolve school membership, check permission, enforce MFA where required, call database operations and return minimal DTOs.
- **Postgres command functions** are the only write path. They live in an unexposed schema (app_private), intentionally not callable through Supabase's exposed PostgREST RPC API. TanStack Start server operations call them over a server-only PostgreSQL connection using a dedicated restricted runtime role; they do not call supabase.rpc() for private-schema functions. Functions use SECURITY DEFINER only where needed, are owned by a dedicated NOLOGIN NOBYPASSRLS function-owner role (not the table owner), set search_path = '', fully qualify every object, and have execute revoked from PUBLIC, anon and authenticated. Only the server runtime role receives execute on named command functions.
- **Domain code** stays provider-neutral. Supabase SDK calls live in infrastructure adapters and server-only modules, not throughout domain logic.
- **No Drizzle dependency or schema ownership.** SQL migrations are authoritative. Generated Supabase TypeScript database types may be committed after migrations; they do not replace SQL review.

The browser receives only the Supabase publishable key and the user's Auth session. It never receives a service-role key, database password, server database credential, secret key or provider credential. Authenticated browser clients receive no direct INSERT, UPDATE or DELETE table privileges. They may read only explicitly granted RLS-protected tables/views or safe read functions. Every mutation goes through a typed TanStack Start server operation and a named private database command function. There is no generic table-write endpoint and no service-role shortcut.

The server verifies the Supabase access token with Auth before opening a database transaction. It uses a server-only database login (rendo_server_login) that may only SET ROLE rendo_runtime; rendo_runtime is a NOLOGIN NOBYPASSRLS role with schema usage and execute grants on named app_private functions, but no table DML or ownership. Inside the transaction the server executes `SET LOCAL ROLE rendo_runtime` and `set_config('request.jwt.claims', verified_claims_json, true)` using claims taken only from the Auth-verified access token; the browser cannot supply or modify these claims. The private command function runs as a separate NOLOGIN NOBYPASSRLS function-owner role, which is not a table owner and has only the minimum table privileges needed. RLS policies for that function-owner role independently check auth.uid(), active membership, action permission, module entitlement, subscription state and record scope. A function validates typed arguments and business invariants, invokes a common permission/MFA gate for every command (which requires the signed JWT's AAL claim to be `aal2` whenever that permission requires MFA), performs the mutation, and inserts the audit_events row in the same transaction. If the audit insert or any validation fails, the entire transaction rolls back. Any failed check raises an error and rolls back both mutation and audit. The DB login credential is provisioned outside committed migrations and stored only in server environment secrets; migrations never embed passwords.

### Request sequence

1. Browser signs in with Supabase Auth and receives a short-lived session.
2. User chooses one of the schools returned by a membership query. The selected school ID is a selector, not proof of access.
3. Each server operation obtains the authenticated user ID from the verified Supabase session; it does not accept an actor ID from the browser.
4. The operation validates the requested school against an active membership in the database and checks the required permission and module entitlement.
5. The server verifies the access token with Supabase Auth, opens a server-only PostgreSQL transaction as rendo_server_login, switches to rendo_runtime, and sets the verified JWT claims transaction-locally. It calls a specific app_private command function by parameterised SQL (not through PostgREST RPC); auth.uid() and auth.jwt() resolve only from those verified claims. No browser-controlled actor, role, AAL or claims are accepted.
6. The command function validates input and business state, checks membership/permission/module/subscription and the required AAL2 assurance, and mutates through its narrowly privileged function-owner role. RLS also applies to that function-owner role. It appends audit and outbox rows in the same transaction; any error rolls everything back.
7. Responses contain only the fields needed by the UI. Errors do not disclose whether another school's records or a particular account exist. Authenticated clients cannot bypass the server by calling Supabase's Data API directly: table DML grants are absent, explicit deny policies are installed, and app_private is not an exposed API schema.

## 2. Identity, school selection and sign-in

### Identity linkage

- Supabase owns `auth.users`.
- `public.users` is the Rendo person profile, with a unique, non-null `auth_user_id` referencing `auth.users(id)` (one-to-one, `ON DELETE RESTRICT`). It contains only profile fields such as display name and contact preferences; no password or auth secret.
- `public.user_auth_identities` may be retained as a constrained mapping/audit aid for verified email/phone identifiers if needed, but it must not become a parallel credential store. Its identity values must be unique after normalisation and readable only by the account owner and narrowly authorised server operations.
- A person may have many school_memberships; membership and role assignments are school-scoped. A person who belongs to several schools signs in once, then selects the active school for the current workspace.
- Profile creation: a narrowly scoped trigger on auth.users invokes app_private.on_auth_user_created() and inserts a minimal public.users row containing only the new auth_user_id and timestamps. It is idempotent and cannot grant a school, role or platform privilege. The trigger ignores user_metadata for authorisation and does not copy arbitrary metadata. A signed-in user completes safe profile fields through a validated server operation after email/phone verification. A migration test proves every new Auth user gets exactly one profile row and no membership.
- Sign-in lookup: the client submits the normalised email or verified E.164 phone directly to Supabase Auth signInWithPassword. Rendo does not query public.users to discover whether an account exists and exposes no email/phone lookup endpoint. Auth handles identifier-to-credential lookup; Rendo returns uniform errors and rate-limits attempts.
- Deactivating a membership removes access to that school without deleting the person's global account or other school memberships.

### Sign-in flow

1. Sign-in accepts either a normalised email address or E.164 phone number plus password and submits it directly to Supabase Auth. Auth performs identifier lookup and password verification; Rendo does not create a public account-lookup endpoint. The UI returns the same generic response for unknown account, wrong password, disabled account and other credential failures.
2. Phone numbers are verified before they are accepted as a sign-in identifier. Email verification policy is configured for account recovery and contact assurance.
3. SMS is used only for Auth phone verification and phone-based password recovery. It is not used for routine sign-in or school notifications. Invitations may target either a verified email address or an E.164 phone number. A phone invitation is created without sending an SMS; the authorised inviter shares the one-time invitation code or link out of band. The invitee must sign in and complete a fresh Supabase Auth phone OTP challenge for the exact same phone number before accepting it. Email invitations may be delivered by the configured email adapter.
4. Password reset begins with a generic response and a rate-limited recovery request. A valid recovery OTP creates a short-lived recovery session; the user sets a new password. The phone recovery flow must use Supabase Auth's supported recovery OTP type and be verified against the pinned local Supabase CLI/Auth version before implementation. Do not build a custom password store or send arbitrary OTPs from application code.
5. After sign-in, query the current user's active memberships. If none, show a safe no-school-access screen. If one, the user may be taken directly to it. If several, require explicit school selection.
6. School selection is sent as a request selector (for example a validated request header). Database helper functions read that selector only as a candidate and require a matching active membership for `auth.uid()`. Never trust a school ID, role, permission or active school in `user_metadata`.
7. Role, permission and school-module changes take effect on the next request. Sensitive role changes should revoke sessions or require reauthentication as appropriate.

### Multi-factor authentication

Require two independently enrolled TOTP authenticator factors for platform administrators, school owners, bursars and any role granted sensitive finance approval or payment/refund authority: a primary authenticator and a backup authenticator on a separate device/account. Supabase's [published JavaScript MFA reference](https://supabase.com/docs/reference/javascript/auth-mfa) says recovery codes are not supported for application users; the Auth client supports multiple TOTP factors (up to ten), so Rendo must not design around recovery codes. Supabase Dashboard recovery codes are not the same as recovery codes for Rendo's end users. The current repository has no supabase/config.toml, no @supabase/supabase-js dependency in package.json and no pinned local Supabase CLI/Auth version, so there is no project-pinned client/Auth version to test yet. The published JavaScript API reference is the current public contract: it says app-user recovery codes are not supported and multiple TOTP factors are supported. Phase 1 must add and pin the CLI/client/Auth versions, then run local integration tests before implementation. If a future pinned version officially supports end-user recovery codes, this can be revisited through an ADR, but the backup authenticator remains the safe baseline.

Enforce AAL2 in every sensitive server operation and private database command function using the signed Auth assurance claim, not by hiding controls in the UI. Every write command invokes a common assert_actor_permission_and_mfa helper: it always validates the actor, active membership, action permission, module, subscription and record scope, and it requires AAL2 whenever the permission's risk policy marks MFA mandatory. A privileged account is not considered enrolled until both factors are verified. Replacing a lost factor requires the surviving factor plus reauthentication; if both are lost, use a documented identity-proofed, two-person platform recovery process with notifications and immutable audit, never a single school user's unilateral reset. Enrollment, challenge, factor removal and recovery events are audited.

### SMS provider cost and local testing

Use **Africa's Talking** as the initial Uganda SMS provider candidate, subject to account onboarding, sender-ID approval and an end-to-end delivery test. Supabase does not provide Africa's Talking as a built-in Auth SMS provider. Configure Supabase Auth's [Send SMS Auth Hook](https://supabase.com/docs/guides/auth/auth-hooks/send-sms-hook) to call a dedicated server-side Edge Function/HTTP endpoint named `send-auth-sms`. Its published Uganda bulk SMS pricing currently lists local traffic at **UGX 27/SMS for MTN** and **UGX 25/SMS for Airtel** in the lowest listed spend band; higher spend bands reduce those rates. The published sender-ID table lists **MTN maintenance at UGX 250,000/month** and **Airtel setup at UGX 250,000** (no monthly maintenance shown for Airtel). These are provider-published prices, may change, and do not establish that an OTP sender ID is already approved. Sources: [Africa's Talking Uganda pricing](https://africastalking.ug/pricing?lang=en) and [Twilio Uganda SMS pricing](https://www.twilio.com/en-us/sms/pricing/ug). Confirm the OTP route, tax, minimum top-up, sender-ID approval and any carrier charges before launch. Do not activate a paid account in Phase 0.

Supabase integration details are defined in the preceding SMS provider paragraph. The Auth SMS hook handles only Supabase Auth phone verification and recovery; it must never send invitation messages. Local development uses the fake adapter/test OTPs and never sends real SMS.

Email sender: use Resend for transactional Auth emails and school invitations. Configure Supabase Auth's Send Email Hook (or the supported custom SMTP route after local-version verification) to a server-only mail adapter that sends through Resend; school invitation emails use the same adapter. Verify sender domain, templates, SPF/DKIM/DMARC and delivery before pilot. Invitations contain a single-use, short-lived token and are sent only to the intended email address; no SMS invitation fallback. Resend credentials remain server-only. Resend currently lists a Free tier at US$0/month for 3,000 transactional emails/month (100/day), and Pro at US$20/month for 50,000/month; paid overage is listed at US$0.90 per additional 1,000 emails. These limits/prices can change; verify before activation. The free tier is the proposed pilot starting point if its daily cap and deliverability are sufficient. Alternative: another transactional sender such as Amazon SES or a school-managed SMTP relay; compare deliverability, data processing terms and total cost before switching. No paid activation is part of Phase 0. Source: https://resend.com/pricing.

Alternative: Twilio's Uganda page lists outbound SMS at **US$0.3289 per segment** as of November 2026, with possible additional carrier fees; this is materially more expensive on the published list price. Recheck both providers before contracting. Local development uses Supabase's local Auth test OTP configuration / test numbers and a fake SMS/email adapter; no real messages are sent and no paid provider is required for local tests.

## 3. Tenant and permission model

### Tenant boundary

Every tenant-owned row carries `school_id`. Cross-tenant foreign keys include `school_id` in the referenced key (for example `FOREIGN KEY (student_id, school_id)`). A plain UUID foreign key to another tenant's row is not sufficient.

Replace the current `app.current_school_id` and `app.current_user_id` trust model with database-derived identity:
- actor identity comes only from `auth.uid()`;
- map `auth.uid()` to `public.users.auth_user_id`;
- obtain the requested school from the request context only as a candidate selector;
- verify an active `school_memberships` row for that user and school inside the database;
- verify an active role assignment and the required permission for the requested action;
- verify the module is enabled for that school where the operation belongs to an optional module.

Use small functions in the non-exposed `app_private` schema: `current_rendo_user_id()`, `requested_school_id()`, `is_active_member(school_id)`, `has_school_permission(school_id, permission_key)`, `has_module(school_id, module_key)`, `requires_aal2()` and `assert_actor_permission_and_mfa(...)`. These are policy/helper functions, not command endpoints. Because RLS expressions execute as the querying role, explicitly grant `USAGE ON SCHEMA app_private` and `EXECUTE` on only the reviewed, read-only helper allow-list to `authenticated`: `current_rendo_user_id()`, `requested_school_id()`, `is_active_member(uuid)`, `has_school_permission(uuid,text)`, `has_module(uuid,text)`, and `requires_aal2()`. The first two expose only the current JWT subject mapping and untrusted request selector; membership/permission/module helpers return booleans only. `assert_actor_permission_and_mfa(...)` and all mutation/administration functions are not in this allow-list: revoke execute from `PUBLIC`, `anon` and `authenticated`, and grant command execution only to the restricted server runtime role. Keep the schema unexposed in PostgREST. Every helper fails closed on missing/invalid identity, selector, membership, permission, module or assurance. Membership lookups inside RLS must avoid recursive policy evaluation, using a narrowly scoped `SECURITY DEFINER` helper only where necessary; helpers use `search_path = ''` and fully qualified names.

The browser cannot set a trusted Postgres session variable to become another user or school. Supabase/PostgREST request headers are untrusted input. A school selector from a header or parameter is safe only because the database validates it against `auth.uid()` and active membership on every operation.

### Privilege baseline and exposed schemas

For every migration:
1. Revoke default table, sequence and function privileges from `anon`, `authenticated` and `PUBLIC` in exposed schemas (including future-object default privileges).
2. Enable RLS on every table in every exposed schema, including catalog/reference tables such as `permission_catalog` and `module_catalog`. PostgreSQL views do not support table RLS; every exposed view must instead use `security_invoker = true`, expose only explicit columns, and rely on RLS-protected base tables plus column-level SELECT grants. CI fails on any exposed table without RLS or any view without security_invoker.
3. Grant authenticated only the minimum SELECT privileges needed for explicitly approved RLS-protected read tables/views. Revoke INSERT, UPDATE and DELETE table privileges from anon and authenticated on every exposed table. Do not grant authenticated sequence usage for write paths.
4. Create separate SELECT, INSERT, UPDATE and DELETE policies for each exposed table, each explicitly TO authenticated. SELECT policies express the role/record scope. INSERT, UPDATE and DELETE policies for authenticated are explicit deny policies (WITH CHECK (false) / USING (false)) because all writes must use private command functions. The function-owner role has its own narrowly scoped RLS policies for command execution. No anon policy grants access to school data.
5. Views use `security_invoker = true`; grant SELECT only on the specific underlying columns required by each view. Avoid views that bypass tenant RLS.
6. Add an automated schema test that fails on any exposed table/view without RLS or any grant outside an explicit allow-list.

Server operations and every private command function check permission again before writes. Authenticated users cannot write directly through the Data API even if they know a table name or UUID. RLS is an independent boundary, not a replacement for input/business validation. Never use user_metadata to make access decisions. Append-only history and audit tables deny update/delete even to the function-owner role; their insert path is restricted to the audited command functions.

## 4. First-release data model

Names below are logical design names. Phase 0 does not create them. Existing migrations 0001–0005 remain the historical SQL baseline; Phase 1 must preserve their meaning and add Supabase-compatible changes only in new migrations. Where a current table is superseded, use a forward migration and a reviewed compatibility path rather than editing an applied migration.

### 4.1 Identity, tenant, permissions and operations

| Table | Purpose and key relationships | Tenant / integrity notes |
|---|---|---|
| `auth.users` | Supabase-managed login identity. | Never duplicate password credentials in public tables. |
| `public.users` | One profile per `auth.users` row via unique `auth_user_id`. | Self profile is visible to its owner; school member directory is visible only to permitted members in that school. |
| `user_auth_identities` | Optional verified email/phone lookup metadata linked to `users`. | No credential material; strict uniqueness and narrow access. |
| `schools` | School identity, slug, name, type, country and lifecycle. | School row access requires active membership; creation via onboarding operation. |
| `school_memberships` | Links user to school, status, invitation/activation timestamps. | Composite unique keys; membership can be revoked independently per school. |
| `roles` | School-scoped role definitions, including built-in roles. | Built-in role capabilities cannot be escalated past platform guardrails. |
| `permission_catalog` | Stable permission key, module, description and risk level. | RLS enabled; no direct client grants; catalog delivered through server DTOs. |
| `role_permissions` | Permission grants to a role. | Composite FK to role and school; only owner-authorised role administration. |
| `membership_roles` | Assigns one or more roles to a membership. | Composite FK includes school; owner-only changes with MFA and audit. |
| `module_catalog` | Platform-maintained module keys and dependency metadata. | RLS enabled; no direct client grants. |
| `school_modules` | Per-school module enablement, plan state and effective dates. | School owner may request changes; platform policy controls hard entitlements; server/RLS enforce. |
| `school_settings` | School profile, locale, timezone, branding and configuration. | School-scoped; sensitive changes audited; values returned through role-safe views/functions. |
| `audit_events` | Append-only actor, school, action, resource, outcome, request ID, timestamp and safe metadata. | No update/delete; no secrets or unnecessary student PII in metadata. |
| `outbox_events` | Versioned domain events written with the source mutation. | Append-only; consumer access is server-only and school-scoped. |
| `processed_events` | Idempotent consumer receipt keyed to event and school. | Composite FK to outbox; server-only. |
| `idempotency_records` | Deduplicates retried commands and sync requests. | Unique by school, actor/operation and idempotency key; server-managed. |
| `school_invitations` | Hashed one-time invitation secret, intended verified email or E.164 phone, allowed role, expiry, inviter and status. | Never store the secret in plaintext. Email may be delivered by email adapter; phone invitation code/link is shared by inviter out of band with no system SMS. Acceptance requires the same verified contact and school. |
| `school_creation_requests` | Verified requester, proposed school details, status and review assignment. | New schools require platform-administrator approval by default; request does not create school access. |
| `platform_administrators` | Link from public user profile to platform-level capabilities, status, MFA enforcement and grant/revoke history. | Created only by controlled bootstrap/dual-control operation; never from signup metadata or school roles. No standing school-data access. |
| `support_access_grants` | School-approved support grant, named platform administrator, approver, scope, read-only flag, start/end and revocation. | Maximum four hours, explicit school-owner/authorised-admin approval, read-only and audited; extension requires a new grant. |
| `support_access_events` | Append-only requested/approved/started/expired/revoked/used events. | No update/delete; records school notification and each support session. |
| `subscription_plans` | Platform plan definitions, prices, entitlements and policy defaults. | Platform-admin managed; schools cannot alter platform plan policy. |
| `school_subscriptions` | School plan, billing dates, overdue age, current access state and verified settlement reference. | State is derived/transitioned by server command; database gates all writes and module use. |
| `subscription_events` | Append-only reminder, grace, read-only, suspended, payment-verified and reinstatement history. | Platform/system operation only; no school-side editing. |
| `school_export_requests` | School owner request, requested scope/reason, requester and status. | A request cannot itself generate/download an export. |
| `school_export_decisions` | Platform-owner approval/refusal, reason, timestamp and decision evidence. | Separate append-only decision; only platform owner may approve/release. |
| `school_export_artifacts` | Export manifest, private Storage path, checksum, expiry and release event. | Created only after approval; short-lived signed download; all access audited. |

### 4.2 School setup and academics

| Table | Purpose and key relationships | Tenant / integrity notes |
|---|---|---|
| `academic_years` | School year with start/end dates and lifecycle. | One active year per school; dates valid. |
| `academic_terms` | Terms within an academic year. | Composite FK to year/school; dates fall inside year; term number unique per year. |
| `class_levels` | Nursery, P1–P7, S1–S6 or configured levels. | School-scoped code/name uniqueness; not hard-coded to one country's future curriculum. |
| `classes` | Teaching cohort/class level. | Composite FK to class level and school. |
| `streams` | Parallel stream and optional capacity within a class. | Composite FK includes class and school; capacity enforced transactionally. |
| `subjects` | School subject catalogue. | School-scoped codes; optional curriculum metadata. |
| `class_subjects` | Subject offering for a class and academic year. | Composite FKs to class, subject and year; teacher assignment deferred to staff/academic setup phase. |

### 4.3 Students, guardians, admissions and enrolment

| Table | Purpose and key relationships | Tenant / integrity notes |
|---|---|---|
| `student_id_settings`, `student_id_counters` | Per-school student number policy and atomic sequence. | Database generates immutable student number; browser-supplied number is ignored/rejected. |
| `students` | Minimal canonical learner record: school-generated student number, display name, lifecycle state and non-sensitive operational fields. | Unique school/student number; composite key; no medical, safeguarding or government identity-document fields in this table. |
| `student_identity_details` | Restricted legal identity fields and identity-document references (for example legal names and government/birth-document identifiers). | Separate table; only explicit identity permission through private read function; no generic student view includes it. |
| `student_medical_records` | Minimal medically necessary information, access notes and emergency flags. | Separate restricted table; default no role grant; only named staff with explicit medical permission; every read audited. |
| `student_safeguarding_records` | Highly restricted safeguarding/welfare case references and notes. | Separate restricted table; designated safeguarding permission only; never available to teachers/bursars through ordinary student reads. |
| `guardians` | Guardian/contact person. | School-scoped; avoid treating guardian as a login account. |
| `student_guardians` | Many-to-many learner/guardian relation, relationship, primary flag and contact preferences. | Composite FK includes school; enforce one primary contact where required. |
| `student_status_events` | Append-only admission, active, withdrawn, graduated and transfer history. | Append-only and actor-attributed. |
| `student_enrolments` | Annual class/stream placement for a learner. | Composite FKs to student, year, class and stream; prevent duplicate active enrolment. |
| `student_enrolment_events`, `student_enrolment_placement_events` | Append-only lifecycle and placement history. | Corrections are new events with reason, not destructive edits. |
| `admission_cycles` | School-year intake window, capacity policy and application dates. | Owner/registrar-managed. |
| `admission_applications` | Applicant and intended intake; may be linked to a student only after approved conversion. | Applicant contact is not automatically a user account. |
| `admission_application_guardians` | Guardian relationships on an application. | School-scoped composite FKs. |
| `admission_documents` | Private metadata for supporting documents uploaded by authorised school staff on behalf of an applicant. | Applicants have no account and anonymous access is denied; no applicant upload path in first release. Staff upload only after verifying the applicant through admissions workflow. File type/size checked server-side; malware scan before trusted use. |
| `admission_reviews`, `admission_offers`, `admission_waitlist_entries` | Review decisions, offer expiry/response and ordered waitlist. | Append-only decision history; offers do not themselves create confirmed enrolment. |
| `admission_events` | Append-only status, reviewer and conversion history. | Idempotent conversion to student + enrolment. |
| `student_card_templates`, `student_card_issues`, `student_card_events` | Existing card template, immutable issue snapshot, verification-token hash and issue/revoke history. | Preserve composite tenant FKs; raw QR verification token never stored or exposed in logs. |

### 4.4 Staff

| Table | Purpose and key relationships | Tenant / integrity notes |
|---|---|---|
| `staff_profiles` | School-specific staff identity and employment-facing profile, optionally linked to a global user. | A staff profile is not automatically a login or permission grant. |
| `staff_employment_records` | Effective-dated job, department, employment type, dates and status. | History retained; overlapping active employment records constrained. |
| `staff_documents` | Private contract, qualification and identity document metadata. | Private Storage, least-privilege access, retention schedule. |
| `staff_events` | Append-only hire, role/job change, leave/exit history. | Does not itself grant application roles. |
| `staff_class_subject_assignments` | Teacher/class/subject assignment, effective-dated. | Composite FKs to school/class/subject/staff and year; used to constrain marks entry. |

Payroll is not in the first release unless later explicitly approved; staff records do not imply payroll execution.

### 4.5 Attendance

| Table | Purpose and key relationships | Tenant / integrity notes |
|---|---|---|
| `attendance_registers` | Register header for school/date/class/session and register owner. | Unique school/class/date/session; teacher must be assigned or hold override permission. |
| `attendance_records` | One learner attendance state per register. | Composite FK to learner/enrolment/register; unique register/student; statuses present, absent, late, authorised absence. |
| `attendance_adjustment_requests` | Proposed correction, reason, requester and approver. | Posted records corrected by approved amendment, never silent overwrite. |
| `attendance_events` | Append-only register close, correction and approval history. | Audit actor, source device and timestamps. |
| `attendance_sync_batches` | Offline upload envelope, idempotency key, device ID, client capture range and server receipt. | Server revalidates each row and returns per-row accepted/conflict/rejected result. |
| `offline_device_sessions` | Last successful sync, expiry, device binding and revocation state. | Maximum 30 days offline; warning from day 25; server-issued expiry; device clock is untrusted. |

### 4.6 Marks and report cards

| Table | Purpose and key relationships | Tenant / integrity notes |
|---|---|---|
| `grading_scales`, `grade_bands` | Effective-dated school grading rules and ranges. | No overlapping bands; scale version captured by assessments/results. |
| `assessment_periods` | Term/year and assessment window. | Composite FK to academic year/term. |
| `assessments` | Assessment/exam definition, class/subject/period, maximum score and status. | Only assigned teachers/authorised exam staff can enter marks. |
| `assessment_components` | Optional papers/components/weights. | Weight totals and maximums validated. |
| `marks` | Learner/component score and state (scored, absent, exempt, missing). | Unique learner/assessment/component; no arbitrary grade values; versioned writes. |
| `mark_batches`, `mark_approvals` | Draft submission batch and separate moderation/approval decision. | Author cannot approve own batch where separation is required by school policy. |
| `published_results` | Immutable publication snapshot and publication metadata. | Results visible only to authorised staff in first release; parent/student access deferred. |
| `report_card_templates`, `report_card_runs`, `report_card_snapshots` | Template version, generated batch and immutable learner report snapshot. | Private Storage PDF artifacts; regenerate as a new version; log print/export. |

### 4.7 Fees and ledger

| Table | Purpose and key relationships | Tenant / integrity notes |
|---|---|---|
| `fee_categories` | School fee types. | School-scoped; active/inactive history. |
| `fee_structures`, `fee_structure_versions`, `fee_structure_lines` | Class/year/term fee schedules with versioned line items. | Existing invoices snapshot the applied charge; later structure edits do not rewrite them. |
| `payer_assignments` | Guardian/family/sponsor responsibility by learner and category. | Explicit effective-dated allocation; payer is distinct from learner. |
| `invoices`, `invoice_lines` | Issued charges and line snapshots. | Posted invoices are immutable; correction via credit/reversal/adjustment. |
| `payment_attempts` | Hosted checkout request and status lifecycle. | Rendo never receives or stores card/mobile-money PINs. |
| `provider_events` | Raw/minimised callback envelope, provider event ID and verification result. | Signature verification, replay protection and unique provider event ID. |
| `payments`, `payment_allocations` | Verified incoming payment and allocation to invoices. | Payment posts only after provider verification/reconciliation; duplicate references blocked. |
| `receipts`, `receipt_events` | Immutable receipt number/snapshot and reissue/reversal history. | No silent edit or deletion. |
| `manual_payment_submissions` | Bursar-entered cash, bank-slip or school-approved third-party payment reference (including SchoolPay-style evidence). | Starts pending; creator cannot verify their own entry; no ledger credit until independently verified. |
| `payment_evidence` | Private evidence metadata and object path linked to a manual/provider payment. | Bank-slip and third-party references require evidence; cash requires receipt/count evidence under school policy. |
| `payment_verifications` | Independent approval/rejection of manual payment evidence. | Verifier must differ from creator; verified payment is posted atomically. |
| `opening_balance_imports` | Controlled opening learner balances with source, as-at date and approval. | Imported as balanced opening journal entries; never inserted as arbitrary mutable balances. |
| `discount_awards` | Approved discounts/waivers applied to a learner/invoice/fee line. | Reason, authoriser, effective period and immutable application snapshot; posted adjustments use ledger entries. |
| `bursary_awards` | Full/partial bursary or sponsor award and funding source. | Approval and effective dates; creates a traceable credit/contra-revenue journal, not an editable invoice balance. |
| `payment_plans`, `payment_plan_installments` | D15 schedule of instalments against an existing invoice. | Plan changes schedule only; never rewrites the posted invoice or ledger. Changes are versioned/audited. |
| `collection_records` | Arrears follow-up owner, balance snapshot, notes and promises to pay. | Restricted finance access; append-only notes/events for collection history. |
| `refund_requests`, `refunds` | Requested/approved/refused/provider-confirmed refund. | Requester and approver must differ; no self-approval; provider result/evidence required before posting refund. |
| `ledger_accounts`, `journal_entries`, `journal_lines` | Immutable double-entry ledger. | Every posted journal balances; lines are immutable; reversal journal references original. |
| `financial_periods` | School-controlled posting periods and close status. | Closed period changes require controlled adjustment workflow. |
| `reconciliation_items` | Unmatched/under/over payment queue with named owner. | No unverified amount is treated as settled or allocated; resolution is an audited command, not direct row editing. |

**Non-custody:** Rendo does not receive, pool, hold, route or settle school money. The licensed provider's hosted checkout and settlement send funds directly to the school's merchant account. Rendo stores the payment evidence, verification result, allocations and accounting entries only. Obtain written Ugandan legal advice on the boundary before enabling live payment integrations.

## 5. Roles and permission matrix

Permissions are stable keys, not UI labels. The database checks permission per action and row. The following are first-release defaults; school owners can delegate only within guardrails. A user may hold multiple roles. If a user has several roles, effective permission is the union of explicitly granted capabilities, minus hard-deny platform/security rules. No role implies access to another school.

### Role intent

| Role | Scope |
|---|---|
| Platform administrator | Platform configuration, subscription administration, school-creation approval, export approval and support-grant workflow only. No standing school-data access. |
| School owner | Full school administration, membership/roles, modules, data and finance oversight; MFA mandatory. |
| Headteacher | School operations, staff/student oversight, academic and attendance approvals; no platform-level settings or unrestricted finance administration. |
| Registrar | Admissions, student records, guardians, enrolment, class allocation and student documents. |
| Teacher | Assigned classes/subjects only; attendance for assigned registers; marks entry for assigned assessments; limited staff profile. |
| Bursar | Fee setup, invoices, verified payments, receipts, reconciliation and finance approvals; MFA mandatory. |
| Accountant | Read financial reports and ledger; prepare permitted journals/reconciliation; approval limits configurable; MFA if granted sensitive finance authority. |
| Staff administrator | Staff profiles, employment documents and assignments; no access to student medical/finance records by default. |
| Designated medical/safeguarding officer | Explicitly granted restricted medical/safeguarding access for assigned cases only; no automatic access from a general staff role. |

### Action-by-action baseline

Legend: **A** allow; **L** limited to assigned classes/records or preparation; **R** read only; **—** deny. Every action remains constrained by school membership, active module, record relationship, MFA requirement and RLS.

| Resource / action | Owner | Headteacher | Registrar | Teacher | Bursar | Accountant | Staff admin |
|---|---:|---:|---:|---:|---:|---:|---:|
| School profile: select | A | R | R | R | R | R | R |
| School profile: insert/update/delete | A | — | — | — | — | — | — |
| Memberships/invitations: select | A | R | L | — | — | — | L |
| Memberships/invitations: invite/revoke | A | L | — | — | — | — | — |
| Roles/permissions: select | A | R | — | — | — | — | — |
| Roles/permissions: insert/update/delete | A | — | — | — | — | — | — |
| Module switches: select | A | R | — | — | — | — | — |
| Module switches: change | A (within plan) | — | — | — | — | — | — |
| Academic years/terms: select | A | A | A | L | R | R | — |
| Academic years/terms: create/update/close | A | A | L | — | — | — | — |
| Classes/streams/subjects: select | A | A | A | L | R | R | — |
| Classes/streams/subjects: create/update/archive | A | A | L | — | — | — | — |
| Student profiles: select | A | A | A | L (assigned learners) | L (billing fields only) | L (billing fields only) | — |
| Student profiles: create/update | A | L | A | — | — | — | — |
| Student status/transfer: decide | A | A | L (prepare) | — | — | — | — |
| Guardians: select/update | A | A | A | L (contact only if assigned) | L (payer contact only) | L (payer contact only) | — |
| Student documents: select/upload | A | A | A | L (only assigned educational docs) | — | — | — |
| Admissions applications: select | A | A | A | — | — | — | — |
| Admissions applications: create/review/offer | A | A | A | — | — | — | — |
| Admissions conversion/enrolment | A | A | A | — | — | — | — |
| Staff profiles: select | A | A | L | R (self/assigned team) | — | — | A |
| Staff profiles: create/update/employment docs | A | A | — | — | — | — | A |
| Staff role assignment: change | A | A (limited) | — | — | — | — | — |
| Attendance registers: select | A | A | A | L (assigned) | — | — | — |
| Attendance registers: create/mark | A | A | L | L (assigned) | — | — | — |
| Attendance correction: request | A | A | A | L | — | — | — |
| Attendance correction: approve | A | A | — | — | — | — | — |
| Assessments/marks: select | A | A | L | L (assigned) | — | — | — |
| Assessments: create/configure | A | A | L | — | — | — | — |
| Marks: enter/submit | A | A | — | L (assigned) | — | — | — |
| Marks: moderate/approve/publish | A | A | — | — | — | — | — |
| Report cards: generate/print | A | A | L | L (assigned, if allowed) | — | — | — |
| Fee structures: select | A | R | — | — | A | R | — |
| Fee structures: create/update | A | — | — | — | A | L (prepare) | — |
| Invoices: select | A | R (summary) | — | — | A | A | — |
| Invoices: create/issue/adjust | A | — | — | — | A | L (prepare) | — |
| Payments: select/reconcile | A | R (summary) | — | — | A | A | — |
| Payments: verify/allocate/receipt | A | — | — | — | A | L (prepare) | — |
| Refunds/journals: prepare | A | — | — | — | A | L | — |
| Refunds/journals: approve/post | A | — | — | — | A (within limits) | — (unless separately authorised) | — |
| Ledger: select/export | A | R (summary) | — | — | A | A | — |
| Audit events: select | A | R (school operations) | L (own actions) | L (own actions) | R (finance) | R (finance) | L (staff) |
| Audit events: insert/update/delete | server-only append | server-only append | server-only append | server-only append | server-only append | server-only append | server-only append |

**Platform administrator:** may manage global catalogues, subscription state and platform configuration through platform operations. Any exceptional support access to school data is time-limited (maximum four hours), approved by a school administrator, read-only by default, notified to the school, and audited (R3/D18). Platform administrator has no standing school-data select/insert/update/delete permission.

**Sensitive columns:** medical, safeguarding and identity-document fields require separate narrow permissions; access to ordinary student profile does not imply access to those columns. Bursar access to student finance is limited to payer/invoice-related fields. A generic `students.*` response must not leak restricted columns.

## 6. Table-by-table enforcement approach

- **Identity/global:** `users` select self or school directory only with a school-scoped directory permission; update self for safe profile fields. `user_auth_identities` self-only or server-only. No public account enumeration.
- **School and membership:** school select requires active membership; update only owner permission. Membership select requires membership-management permission (or own membership); insert/update/delete only through invitation/membership server operations. Role and role-permission writes are owner-only and cannot grant platform-only keys.
- **Catalogs:** `permission_catalog` and `module_catalog` have RLS enabled and no direct anon/authenticated grants/policies; read via a safe server-produced catalogue or narrowly granted read-only RPC if needed.
- **Academic structure:** select requires active membership and relevant academic read permission; insert/update require the corresponding manage permission; delete is generally denied after referenced records exist (archive/close instead).
- **Students/admissions:** separate select/insert/update/delete policies; delete is denied for official learner, application and history rows. Use status transitions, withdrawal, anonymisation/retention workflow and append-only events. Application withdrawal is a controlled state transition.
- **Staff:** access is restricted to staff permissions and self-service fields. Staff exit/status history is append-only. A staff record does not automatically grant membership.
- **Attendance:** select requires attendance read permission and class scope; insert requires assigned teacher/attendance mark permission; update is limited to an open register or approved correction path; delete denied for posted attendance. Close and correction use server operations.
- **Marks/report cards:** marks select requires class/assessment assignment; insert/update only while assessment is open and before submission; after submission, corrections require moderation. Published results/report snapshots are immutable; delete denied.
- **Fees/ledger:** draft invoices may be edited by permitted finance roles before issue; issued invoices and receipts are immutable. Payment rows and ledger lines are append-only. Reversals/credit notes are new entries. No client-side direct ledger posting; posting is one transactional server operation.
- **Audit/outbox/idempotency:** audit and event history are append-only; no direct client update/delete. Outbox processing and idempotency maintenance are server-only. Client reads are limited to safe operation status.
- **Storage:** bucket object access is separately checked against school, row permission and object metadata; Storage policies are not a substitute for server checks.

## 6A. Complete table-by-table permissions for every first-release table

Role codes: PA platform administrator; O school owner; H headteacher; R registrar; T assigned teacher; B bursar; A accountant; SA staff administrator; M specifically appointed medical/safeguarding officer. “Server” means a named private command function or Auth-managed operation, never direct browser DML. “—” means denied. These are maximum logical permissions; active membership, class/record scope, module, subscription, MFA and support-grant checks still apply. All table INSERT/UPDATE/DELETE privileges are revoked from authenticated; this matrix describes which role may request the corresponding command. Physical DELETE is denied for official/history/financial rows; use archive, revoke, withdrawal, reversal or retention workflows.

| Table(s) | SELECT (role/scope) | INSERT command | UPDATE command | DELETE |
|---|---|---|---|---|
| auth.users | Supabase Auth only; self profile through Auth API | Supabase Auth only | Supabase Auth only | Supabase Auth controlled closure only |
| public.users | Self; safe school directory fields for O/H/SA | Auth trigger only | Self safe profile; O/SA contact administration | —; controlled anonymisation only |
| user_auth_identities | Self-safe metadata; server only for lookup | Auth verification operation | Auth verification operation | — |
| schools | O/H/R/T/B/A/SA active members; PA only under active support grant | PA approves school_creation_requests | O safe settings only; platform lifecycle command | — |
| school_creation_requests | Requester and PA | Verified requester | PA review command | — |
| school_memberships | Own row; O; H limited staff directory; R/SA limited administration | Invitation acceptance / owner onboarding command | O membership status command | —; revoke instead |
| roles | O; H read-only; PA platform catalogue only | O custom-role command within guardrails | O custom-role command | — for built-in/assigned roles; archive custom roles |
| permission_catalog | Safe catalogue through server read function; PA | Migration/platform catalogue only | Migration/platform catalogue only | — |
| role_permissions | O; H read-only | O role delegation command | O role delegation command | O revoke custom grants through command |
| membership_roles | O; own effective roles; H limited | O role assignment command | O role assignment command | O revoke command; last owner protected |
| module_catalog | Safe catalogue through server read function; PA | Migration/platform catalogue only | Migration/platform catalogue only | — |
| school_modules | O; H read-only | O request / PA entitlement command | O within plan; PA platform entitlement command | —; disable instead |
| school_settings | O/H/R/B/SA scoped settings; T safe operational settings only | O settings command | O settings command; H limited academic settings | — |
| audit_events | O; H school operations; R/T own actions; B/A finance scope; SA staff scope; PA only under grant | Audited command functions only | — | — |
| outbox_events | Server consumers only; safe event status for O if exposed | Source command only | Server delivery-state command only | — |
| processed_events | Server only | Server consumer only | — | — |
| idempotency_records | Server only; user sees own safe operation status | Server command only | Server command only | Retention job only under policy |
| school_invitations | O; H/SA limited invitations; invitee status via safe server response only | O/authorised SA invite command | O revoke command | —; expire/revoke |
| platform_administrators | PA self; platform owner/dual-control reviewer | Bootstrap/platform-owner command | Platform-owner command with AAL2 | —; revoke status instead |
| support_access_grants | PA grant participant; school O/approver | PA requests; O/authorised school admin approves | —; immutable grant | — |
| support_access_events | O/H audit scope; PA platform audit | Support system command | — | — |
| subscription_plans | PA; school O sees safe assigned plan via view | PA | PA | —; retire plan |
| school_subscriptions | O/B/A safe billing status; PA | PA/system command | PA/system command after verified settlement | — |
| subscription_events | O/B/A school subscription history; PA | System command only | — | — |
| school_export_requests | School O/requester; PA | O/delegated requester | PA decision workflow only | — |
| school_export_decisions | O/requester and PA | PA decision command | — | — |
| school_export_artifacts | PA; named school O only after release | Export worker after approval | Expiry/revocation command only | Retention worker after expiry/legal hold |
| academic_years | O/H/R; T assigned academic scope; B/A read-only | O/H/R command | O/H/R command while open | —; close/archive |
| academic_terms | O/H/R; T assigned academic scope; B/A read-only | O/H/R command | O/H/R command while open | —; close/archive |
| class_levels | O/H/R; T assigned classes | O/H/R command | O/H/R command | — after references; archive |
| classes | O/H/R; T assigned classes; B/A safe billing class data | O/H/R command | O/H/R command | — after references; archive |
| streams | O/H/R; T assigned classes; B/A safe billing class data | O/H/R command | O/H/R command | — after references; archive |
| subjects | O/H/R; T assigned subjects | O/H/R command | O/H/R command | — after references; archive |
| class_subjects | O/H/R; assigned T | O/H/R command | O/H/R command | — after references; archive |
| student_id_settings | O/R safe settings; counter server-only | Server allocation only | O settings command | — |
| student_id_counters | Server only | Server allocation only | Atomic counter function only | — |
| students | O/H/R; T assigned roster; B/A billing-only view; SA — | O/R registration command | O/R profile command; H limited status | —; withdrawal/anonymisation workflow |
| student_identity_details | O/R with identity permission; other roles — | O/R identity command | O/R identity correction with evidence | —; lawful retention workflow |
| student_medical_records | No direct SELECT; audited restricted read function for M and separately authorised O/H only | M restricted command | M restricted command with audit | — |
| student_safeguarding_records | No direct SELECT; audited restricted read function for designated safeguarding officer only | Designated officer command | Designated officer command with audit | — |
| guardians | O/H/R; T assigned contact-only view; B/A payer-contact-only view | O/R guardian command | O/R guardian command; T correction request only | —; unlink/anonymise |
| student_guardians | O/H/R; T assigned contact view; B/A payer view | O/R link command | O/R preference/link command | O/R unlink command with history |
| student_status_events | O/H/R; T assigned safe status | Lifecycle command only | — | — |
| student_enrolments | O/H/R; T assigned roster; B/A class billing view | O/R enrol command | O/R placement command with history | — |
| student_enrolment_events | O/H/R; assigned teacher safe summary | Enrolment command only | — | — |
| student_enrolment_placement_events | O/H/R; assigned teacher safe summary | Enrolment command only | — | — |
| admission_cycles | O/H/R | O/H/R command | O/H/R command | — after applications; archive |
| admission_applications | O/H/R | R/O/H staff intake command | R/O/H review command | —; withdraw/anonymise |
| admission_application_guardians | O/H/R | R/O/H command | R/O/H command | —; unlink with event |
| admission_documents | O/H/R authorised reviewers | R/O/H staff-upload command only | R/O/H metadata/review command | —; retention workflow |
| admission_reviews | O/H/R | R/H/O review command | R/H/O state transition command | — |
| admission_offers | O/H/R | R/H/O offer command | R/H/O response/expiry command | — |
| admission_waitlist_entries | O/H/R | R/H/O waitlist command | R/H/O ordering/status command | — |
| admission_events | O/H/R | Admissions command only | — | — |
| student_card_templates | O/R | O/R template command | O/R template command | —; retire version |
| student_card_issues | O/R; learner-safe verification result only | Issuance command | Revoke/replace command only | — |
| student_card_events | O/R | Issue/revoke command only | — | — |
| staff_profiles | O/H/SA; staff self; T limited team directory | O/SA staff command | O/SA staff command; self safe-profile request | —; archive |
| staff_employment_records | O/H/SA; staff self released fields | O/SA command | O/SA effective-dated change command | — |
| staff_documents | O/SA; staff self released docs | O/SA upload command | O/SA metadata command | —; retention workflow |
| staff_events | O/H/SA; staff self released history | Staff lifecycle command only | — | — |
| staff_class_subject_assignments | O/H/SA; assigned T | O/H/SA assignment command | O/H/SA assignment command | —; end-date |
| attendance_registers | O/H/R; T assigned | O/H/T assigned create command | O/H/T assigned open-register command | — after creation |
| attendance_records | O/H/R; T assigned | O/H/T assigned register command | T assigned before close; correction command after close | — |
| attendance_adjustment_requests | O/H/R; requester | O/H/R/T request command | Approver command only | — |
| attendance_events | O/H/R; T own register scope | Attendance command only | — | — |
| attendance_sync_batches | O/H; submitting T own batches | Sync endpoint command | Server sync-state command | — |
| offline_device_sessions | O/H; T own device/session | Server issue command | Server revoke/refresh command | — |
| grading_scales | O/H/R; T read for assigned subjects | O/H/R grading command | O/H/R versioned grading command | —; retire version |
| grade_bands | O/H/R; T read for assigned subjects | O/H/R grading command | O/H/R versioned grading command | —; retire version |
| assessment_periods | O/H/R; T assigned | O/H/R command | O/H/R command while draft | — after marks; close |
| assessments | O/H/R; T assigned; B/A — | O/H/R assessment command | O/H/R draft command | — after marks; cancel |
| assessment_components | O/H/R; T assigned; B/A — | O/H/R assessment command | O/H/R draft command | — after marks; cancel |
| marks | O/H/R; T assigned | T assigned entry command; O/H moderation | T assigned before submit; approved correction after submit | — |
| mark_batches | O/H/R; T own batches | T assigned submit command | T draft only; O/H moderation command | — |
| mark_approvals | O/H/R; T own outcome | O/H approver command (not author) | — | — |
| published_results | O/H/R; T assigned summary | Publish command only | —; republish as new snapshot | — |
| report_card_templates | O/H/R | O/H/R template command | O/H/R versioned template command | —; retire |
| report_card_runs | O/H/R; T assigned limited | O/H/R generate command | Worker status only | — |
| report_card_snapshots | O/H/R; T assigned if authorised | Generation command only | — | — |
| fee_categories | O/B/A; H summary | O/B fee setup command | O/B fee setup command | — after use; retire |
| fee_structures | O/B; A read; H summary | O/B prepare command | O/B draft version command | — once issued; retire |
| fee_structure_versions | O/B; A read; H summary | O/B prepare command | O/B draft version command | — once issued; retire |
| fee_structure_lines | O/B; A read; H summary | O/B prepare command | O/B draft version command | — once issued; retire |
| payer_assignments | O/B/A; R contact-only payer view | O/B command | O/B command with history | —; end-date |
| invoices | O/B/A; H summary; R — | B invoice/issue command | B draft only; adjustment command after issue | — |
| invoice_lines | O/B/A; H summary; R — | B invoice/issue command | B draft only; adjustment command after issue | — |
| payment_attempts | O/B/A; payer-safe status | B/server checkout command | Provider/server state command | — |
| provider_events | B/A; server full payload only | Webhook verification command | Server processing state only | — |
| payments | O/B/A; H summary | Provider/manual verified-post command | Allocation correction/reversal command | — |
| payment_allocations | O/B/A; H summary | Verified posting command | Allocation correction/reversal command | — |
| manual_payment_submissions | O/B/A | B record pending payment command | B amend pending only; verifier approval command | — |
| payment_evidence | O/B/A authorised finance staff | B upload evidence command | Metadata correction command | —; retention workflow |
| payment_verifications | O/B/A | Separate verifier command (not creator) | — | — |
| receipts | O/B/A; payer-safe receipt copy | Verified payment posting command | Reprint event only | — |
| receipt_events | O/B/A | Reprint/reissue/reversal event command | — | — |
| refund_requests | O/B/A | B/A/O request command | Separate approver decision command | — |
| refunds | O/B/A | Provider-confirmed refund posting command | — | — |
| ledger_accounts | O/B/A; H summary | O/B controlled chart command | O/B controlled command | — once used |
| journal_entries | O/B/A; H summary | Balanced posting command only | — | — |
| journal_lines | O/B/A; H summary | Balanced posting command only | — | — |
| financial_periods | O/B/A; H read-only status | O/B open-period command | O/B close/controlled adjustment command | — |
| reconciliation_items | O/B/A; named owner | Payment/webhook command creates | Named owner resolves via audited command | — |
| opening_balance_imports | O/B/A | B prepare import; separate approver posts | — after approval | — |
| discount_awards | O/B/A; H summary | B prepare; separate approver approves | Versioned amendment command | — |
| bursary_awards | O/B/A; H summary | B prepare; separate approver approves | Versioned amendment command | — |
| payment_plans | O/B/A; H summary | B create plan | B versioned reschedule command | — |
| payment_plan_installments | O/B/A; H summary | B create plan | B versioned reschedule command | — |
| collection_records | O/B/A | B/A collection command | Append note/status command | — |

No authenticated browser role receives a table write grant, including Owner and Platform Administrator. The role column identifies who may request a specific command; the server derives the actor from the verified session, and the database command checks that actor's current grants and state. PA may not query school tables unless a valid support grant exists. Every exposed table, including platform/control tables and catalogues, still has RLS and the automated grant audit.

### Column-level privacy and role-safe reads

RLS is row-level only. It does not hide individual columns. Therefore:
- Keep students limited to operational fields needed by authorised school roles. Store legal identity details in student_identity_details, medical information in student_medical_records, and safeguarding data in student_safeguarding_records. These tables have their own RLS and permissions and are not joined into ordinary list/detail queries.
- Provide a small set of security_invoker = true views with explicit columns: v_student_directory (safe roster fields), v_student_contact (guardian/student contact fields for registrar and narrowly assigned teacher use), and v_student_billing (student display name/number, class and payer/invoice fields only). Do not create a broad students_with_everything view.
- Sensitive identity/medical/safeguarding detail is read only through named server-invoked `app_private` read functions that check the exact permission, current school, assigned record scope and MFA requirement, then append an access-audit event in the same transaction before returning explicit typed fields. `authenticated` receives no table-level SELECT grant and no SELECT RLS policy on `student_identity_details`, `student_medical_records` or `student_safeguarding_records`; the Data API cannot read these tables directly. The audited read functions are not executable by `anon` or `authenticated`; only the restricted server runtime may invoke them. Never use SELECT *.
- Bursar/accountant views never include DOB, sex, identity-document numbers, medical notes or safeguarding data. Teacher views never include finance, identity-document or medical/safeguarding details. Staff-admin views never include student data. Contact-only access does not imply identity or medical access.
- Any exception is a named permission grant to a named staff membership, with reason, start/end and audit. Default grants are deny.

## 7. School creation, invitations and administration operations

### Create school

By default, a verified person does not create an active school directly. They submit request_school_creation; this creates a school_creation_requests row only. A platform administrator reviews and approves/rejects it using AAL2. On approval, approve_school_creation runs one transaction that:
1. revalidates the request and requester's Auth identity;
2. creates the school and baseline settings;
3. confirms the requester's existing public.users row (created by the Auth trigger; it does not trust user metadata);
4. creates the first active owner membership and immutable owner role;
5. enables only default first-release modules and creates the initial subscription record;
6. appends request decision, audit and outbox events;
7. notifies the owner by email and returns the new school ID.

Only a platform administrator can approve each new school under the default policy. A later ADR may delegate a verified partner onboarding flow, but not silently. The caller cannot supply an owner user ID, arbitrary role IDs, permission grants, platform status or subscription entitlement. A school ID from the browser cannot create an owner membership for someone else.

### Invitations and roles

- An owner/authorised administrator may invite by verified email or E.164 phone and may delegate only roles they are allowed to grant. Email invitations may be sent by the transactional email adapter. For phone invitations, the system sends no SMS: it returns a one-time code or link for the inviter to share directly with the intended person.
- Store only a cryptographic hash of the invitation secret, never the raw code/token. Bind it to the school, intended contact type and exact normalised email/phone, allowed role, inviter and expiry. It is single-use and short-lived.
- Acceptance requires an authenticated account and fresh verification of the same contact: verified email must match an email invitation; a phone invitation requires a Supabase Auth OTP challenge successfully verified for the exact invited E.164 number in the current session. A verified different phone, unverified phone, changed contact, expired or consumed token fails closed. In one transaction create/reactivate membership, assign the permitted role, consume the invitation and append the audit event. No invitation SMS is sent by the system.
- Role changes require owner permission and MFA; prevent removing the last active owner. Owner transfer is a dedicated two-party/reauthenticated workflow.
- Platform support access uses a separate grant record, explicit school approval, maximum four-hour expiry and read-only default.

### Module switches

School module changes are server operations. Validate dependencies, subscription entitlement, effective dates and owner permission. A disabled module is blocked by the server and database operation, not just hidden from navigation. Never delete module data when disabling a module.

## 7A. Platform administration, subscription enforcement and full-data export

### Platform administrators and support access (R3 / D18)

The platform_administrators table is separate from school roles and school_memberships. It maps a global public.users profile to platform capabilities such as platform.schools.approve, platform.subscriptions.manage, platform.exports.decide, platform.support.request and platform.catalog.manage. A school owner cannot grant these permissions. The first platform administrator is provisioned through a documented out-of-band bootstrap requiring two-person approval; subsequent grants/revocations are platform-owner-only command functions, require AAL2, notify the affected person and append immutable audit events. A normal Auth signup never creates a platform-administrator row.

Platform administrators have no standing access to school rows. A support session requires a `support_access_grants` row approved by the school owner or a school administrator explicitly delegated `support_access.approve`. The grant names the platform administrator, school, purpose, allowed diagnostic scope, approver, start and expiry; expiry may be no more than four hours after approval. Default and first-release mode is read-only. Extension requires a new grant. The school is notified when access starts and ends. Every support read is performed only by a named server-invoked audited read function that validates the active grant and permitted scope, then writes a `support_access_events`/access-audit row in the same transaction before returning a minimal result. `authenticated` and platform-admin browser sessions receive no direct SELECT privilege or SELECT policy for school data under support access, and no direct SELECT on sensitive identity/medical/safeguarding tables. The Data API must not be able to perform a support read and bypass its audit. The grant never adds INSERT/UPDATE/DELETE access, never exposes medical/safeguarding or identity-document fields by default, and cannot be used for a full export. Revocation or expiry blocks the next function call.

### Subscription states and database enforcement (R3 / R3a)

school_subscriptions records the current plan, billing period, due date, overdue age, verified payment reference and access state. subscription_events is append-only. State transitions are automatic and evaluated in the database for every command and module check; hiding navigation is not enforcement.

| State | Default timing | School access | Database behaviour |
|---|---|---|---|
| Reminder | 14, 7 and 1 day before due date | Full access | Normal SELECT and command functions; notices recorded. |
| Grace | From due date through 14 days overdue | Full access | Normal SELECT and writes; daily reminders; overdue state visible to authorised finance roles. |
| Read-only | After 14 days overdue until 30 days overdue | Read-only to school users | SELECT continues under normal RLS; every write command fails closed except subscription payment confirmation, billing contact updates and lawful export request handling. |
| Suspended | At 30 days overdue | No ordinary school workspace/data access | School users cannot read operational school data or run business commands. Only narrowly scoped subscription payment/status, account security, support-grant status and lawful export-request operations remain available. Data is never deleted. |

A provider callback is not sufficient by itself. Payment must be verified under R11 against provider evidence and a unique reference. A verified payment invokes apply_verified_subscription_payment, appends a subscription event and restores access immediately. Every command function calls assert_school_subscription_allows(action); RLS read policies also enforce suspended-state restrictions. System reminder jobs carry a distinct restricted service identity, re-check the subscription row, call named private command functions and append their own audit/outbox events; they never run as an unrestricted database owner. R3a defaults are proposed defaults; the founder/Claude must confirm timing and exactly which read-only/billing operations remain available before implementation.

### Full data export request and approval (R3b / D-014)

A school owner (or expressly delegated school.export.request user) creates school_export_requests with purpose, scope and legal/contract reference. The school can read its own request status, but cannot generate the full archive or obtain its Storage path. A platform owner with platform.exports.decide reviews the request and creates an immutable school_export_decisions row approving or refusing it with a reason. Approval triggers a server-side export job that enumerates a versioned manifest, includes authorised school data and Storage objects, verifies checksums, writes a private school_export_artifacts object and logs each stage. Only after the artifact is complete can the platform owner release it to the named school owner through a short-lived signed link. Request, decision, generation, release, download and expiry are audited. Routine reports remain under ordinary school permissions and do not need platform approval.

There is no promised response time for a full-export request (D-014). This commercial control must not be used to defeat mandatory data-subject rights, statutory retention/access obligations or a lawful regulator/court request. The school contract and operating policy require Ugandan counsel review before pilot; the platform must have a separate lawful-request process that can override commercial subscription/export gating when required by law.

## 8. Storage design

All buckets are **private**. Proposed buckets:

| Bucket | Contents | Access rule |
|---|---|---|
| `school-branding` | Logos, letterheads and school document artwork. | Active school member with school settings read permission; upload/update owner only. |
| `student-photos` | Learner portraits. | Student photo read/write permission; teacher access only where necessary. |
| `student-documents` | Birth/transfer/identity and other student documents. | Registrar/owner and explicitly authorised staff; deny teacher/bursar by default. |
| `admission-documents` | Supporting documents uploaded by school staff on behalf of applicants. | Registrar/admissions reviewers only; there is no anonymous or applicant upload path in the first release. |
| `staff-documents` | Contracts, qualifications and staff identity documents. | Staff admin/owner; self-access only to explicitly released documents. |
| `report-cards` | Generated PDFs and report archives. | Staff with report permission; generated learner artifacts are not public. |
| `attendance-evidence` | Optional authorised absence/correction evidence. | Attendance approvers only. |

Object paths begin with opaque school and record IDs, for example `<school-id>/<record-id>/<random-object-id>`; never put names, phone numbers or admission numbers in object keys. Storage policies validate that the path's school is an active membership and that the actor has the relevant permission. Browser clients receive no general bucket write policy. A server upload operation validates the verified actor, permission, MFA where required, file signature/type, maximum size, expected record association and quota; it creates an upload reservation and audit event, streams the object using server-only credentials, then finalises metadata and a second audit event through a private command function. If a one-object signed upload is used for large files, it must be short-lived, bound to one random object path and reservation, and the server must verify the completed object before marking it trusted. No direct broad Storage write is granted. Use short-lived signed download URLs only after a fresh permission check. Never make a bucket public or persist signed URLs in the database.

## 9. Server operations and transactional boundaries

Implement typed server-only use cases, each with input schema, actor/session resolution, membership, permission, module and MFA checks, transaction, idempotency, audit and tests.

| Operation | Atomic work / safeguards |
|---|---|
| `request_school_creation` / `approve_school_creation` | Verified requester submits; platform administrator approves; school/settings/owner membership/modules/subscription/audit created atomically. |
| `create_invitation` / `accept_invitation` | Token hash, expiry, verified contact binding, role guardrails and single-use consumption. |
| `change_membership_roles` | MFA, delegation ceiling, last-owner protection, audit and session refresh/revocation. |
| `set_school_module` | Plan/dependency validation and server/database enforcement. |
| `register_student` | Validate required identity, allocate immutable database student number, create guardians/links/enrolment as requested, append history and audit. |
| `transition_student_status` | Valid state transition, reason and effective date, append status event. |
| `submit_admission_application` / `decide_admission` | State machine, review, offer expiry, waitlist order and audit. |
| `convert_admission_to_student` | Idempotent transaction; create learner and enrolment once; preserve application history. |
| `save_attendance_register` | Validate assigned class, roster, date, statuses and one row per learner; idempotent register save. |
| `approve_attendance_correction` | Separate requester/approver, reason and append-only correction event. |
| `submit_marks_batch` / `approve_marks_batch` | Validate scale, assessment, teacher assignment and completeness; author/approver separation; immutable publication. |
| `generate_report_cards` | Snapshot approved marks and school template version; private PDF artifacts; per-learner outcome and job status. |
| `issue_invoice` / `record_verified_payment` | Immutable invoice snapshot; provider evidence; duplicate event/reference rejection; balanced ledger posting and receipt. |
| `reverse_financial_entry` | New balanced reversal with reason and independent approver; never edit original journal. |
| `create_manual_payment_submission` / `verify_manual_payment` | Bursar records cash/bank-slip/third-party reference with evidence; independent verifier approves and posts. |
| `request_refund` / `approve_refund` | Enforce requester/approver separation and provider-confirmed result. |
| `request_financial_reversal` / `approve_financial_reversal` | Second-person approval, reason and balanced linked reversal. |
| `import_opening_balances` | Prepare and independently approve opening balances; post balanced opening journals. |
| `award_discount` / `award_bursary` | Separate preparation/approval; immutable ledger-backed adjustment. |
| `create_payment_plan` / `reschedule_payment_plan` | Schedule invoice instalments without changing posted invoice. |
| `reconcile_payment` | Resolve named reconciliation item with evidence and audit. |
| `transition_subscription_state` / `apply_verified_subscription_payment` | Automatic R3/R3a state enforcement; verified payment reinstates access. |
| `request_full_school_export` / `decide_full_school_export` / `release_full_school_export` | R3b school-owner request; platform-owner decision; private artifact and audited short-lived release. |
| `approve_support_access` / `revoke_support_access` | School-approved read-only grant, maximum four hours, audit and notification. |

Never trust browser-supplied actor, school membership, role, permissions, generated student number, grade, invoice balance, provider payment status, receipt number or ledger account. Server validates every value against database state.

## 9A. First-release fee operations and controls (D15, R8, R10–R14)

- **Opening balances:** import opening balances as a controlled batch with source/as-at date, per-learner evidence, preparer and independent approver. The posting operation creates balanced opening journals against a defined opening-balance control account. Never write a mutable balance directly onto a student or invoice.
- **Discounts and bursaries:** a permitted bursar prepares a discount/waiver or bursary award with category, reason, funding source, effective date, amount/percentage and evidence. A separate authorised approver approves it. The approved award produces an immutable invoice adjustment or balanced journal entry. Later changes are new adjustment/reversal entries, not edits to posted awards.
- **Payment plans:** payment_plans and payment_plan_installments schedule payment of an existing invoice. They do not change the invoice amount, due total or posted ledger. Changes create a new schedule version and append an event. D15 reminder defaults are 7 days before due date, on due date, and 7 and 14 days after; schools may configure them.
- **Manual payment recording:** a bursar may record cash, a bank-slip deposit or a school-approved third-party payment reference (including a SchoolPay-style reference). The submission records payer, learner/invoice allocation proposal, amount, currency, method, received date, reference and creator. Bank-slip and third-party entries require private evidence; cash entries require a receipt/count record under the school's cash-control policy. The payment remains pending and does not credit the ledger until a different authorised verifier checks evidence and approves it. Creator cannot verify their own submission. Cash is reconciled to a named cash-up record.
- **Provider payments:** hosted checkout and provider callbacks follow R11. The provider settles directly to the school's merchant account. Rendo never receives or holds funds. SchoolPay-style naming describes a manual/reference workflow, not an assumed API partnership or integration.
- **Reconciliation:** every unmatched, underpaid, overpaid, duplicate or unverified item remains in reconciliation_items with a named owner and status. Only an authorised reconciliation command may resolve it, with evidence and audit. No user can mark an unmatched payment as settled by editing a row.
- **Refunds and reversals:** a refund request records requester, source payment, reason, amount and method. The approver must be a different person from the requester; self-approval is rejected by the database function. The provider's confirmed refund result is required before the refund journal is posted. Reversal of any posted payment/journal requires a second authorised person, a reason and a linked balanced reversal. Original payment, receipt and journal remain immutable. A bursar cannot approve their own refund or reversal.
- **Financial periods:** postings require an open financial_periods row. Closing a period is an audited owner/finance-approver operation. Corrections to a closed period use a current-period adjustment referencing the original period; no reopening or rewriting without a separately approved controlled operation.
- **Receipts:** issued receipts are immutable. Reprints use the same receipt number and record a reprint event; a correction/refund produces a linked credit/reversal receipt/event rather than changing the original.

## 10. Offline attendance

Offline capture is limited to the approved actions and the R16 limit:
- A device must first sign in online and complete a successful sync. The server issues a device-bound offline session with last-sync timestamp, expiry and allowed school/classes.
- Device can queue attendance for no more than 30 days from last successful sync. Warn locally from day 25; at day 30 stop new offline work until reconnection. Already queued work remains available for sync.
- Store only the minimum roster fields and the queued attendance payload in local IndexedDB. Do not cache medical notes, guardian contact details, finance or full student profiles.
- Every queued command has a UUID idempotency key, user ID, device ID, school ID, register ID, client capture timestamp, schema version and version of the roster/register it observed.
- Client-provided user, school, device time and record version are claims, not authority. On sync, server verifies the current session, active membership, role/permission, module, device grant, offline expiry, enrolment and register state.
- The server validates each row and returns accepted, duplicate, conflict or rejected outcomes. A conflict preserves both versions for an authorised person to resolve. Never silently overwrite. Work queued by a revoked user is held for review, not automatically posted.
- The device clock can be changed. Server records authoritative received time and treats client capture time as evidence only. Expiry validation uses a server-issued signed token/monotonic elapsed-time strategy where feasible; reconnect checks server time. Device clock rollback must not extend offline permission.
- Local data is cleared only after acknowledged sync or an explicit audited discard. Sign-out/revocation protects the next user of a shared device.

Offline marks are a later approved rule area; this first-release design details attendance only.

## 11. Audit, history and privacy

Audit events record actor (from `auth.uid()`), school, permission, action, resource type/ID, outcome, timestamp, request/correlation ID, source device and minimal before/after hashes or safe diffs. Do not record passwords, OTPs, session tokens, signed URLs, payment secrets or full sensitive payloads.

Audit and domain-history tables are append-only. Corrections are additional events. Audit reads are permission-scoped and paginated; export is a separate audited operation. Protect audit integrity with database privileges and, before production, independent immutable backups. Define retention, lawful access, correction, deletion/anonymisation and data-subject request procedures with Ugandan counsel and the school as controller. Prepare a data protection impact assessment and processor agreement before real pupil data.

## 12. Backups and recovery

Phase 0 does not create or configure a hosted Supabase project. Local development and CI use disposable local Supabase stacks only.

Before production, the availability target is HA plus cross-region recovery, PITR and immutable independent backups (D-006):
- Select a Supabase hosting/region/HA plan only after Uganda latency, cross-border processing, cost and legal review. Supabase's available regions, HA topology and backup/PITR features depend on plan; do not assume an Africa region, automatic cross-region failover or a particular recovery-point objective.
- Define and test explicit RPO/RTO for database, Auth configuration and Storage. HA protects availability within its supported failure domain; it is not a substitute for cross-region recovery or backups.
- Enable database backups/PITR at a plan that supports the required RPO/RTO; document actual retention, restore granularity and cost.
- Create daily encrypted independent backups with a second provider/account and a separately controlled region, including database data and Storage object inventory/objects. Backups must be immutable/WORM where supported, independently credentialed, access-logged and protected against deletion by project administrators. Do not keep the only backup in the same project/account.
- Back up Auth-relevant configuration and recovery procedures without exporting credential secrets in plaintext.
- Restore to an isolated environment at least monthly before pilot, verify row counts, constraints, RLS, storage objects and application login; record restore time and failures. This monthly restore test and daily encrypted second-provider copy are minimum pilot requirements (P-004), not optional future hardening.
- Document cross-region recovery runbooks and perform a failover/restore exercise before production and at a defined recurring interval. A cross-region replica/failover target must not be mistaken for an immutable backup.
- Define RPO/RTO by pilot contract and test them. A backup that has never been restored is not a proven recovery plan.
- Protect backups with least privilege, encryption in transit/at rest, access logging, retention and secure deletion.

## 13. Threat model and controls

| Threat | Example / impact | Required control |
|---|---|---|
| Cross-school IDOR | Browser changes school/student UUID and reads another tenant. | RLS on every exposed table/view; membership + permission predicate; composite tenant FKs; automated A/B isolation tests. |
| Direct Data API write bypass | Signed-in user calls Supabase REST directly instead of the TanStack server. | Authenticated has no table INSERT/UPDATE/DELETE grants; explicit deny policies; private schema is not exposed; named command functions callable only by server runtime; AAL/permission/subscription checks and audit inside transaction. |
| Forged school selector | Client supplies a school ID it does not belong to. | Selector is untrusted; database confirms active membership for `auth.uid()` on every request. |
| Role/permission escalation | Client posts `owner` or changes role metadata. | Never use user_metadata; role grants are DB rows; owner-only server operation; delegation ceiling; audit and MFA. |
| Service-role leakage | Privileged key bundled into Vite client. | Server-only secret module, environment allow-list, build scan for secret-key names and bundle inspection; no secret in public env prefix. |
| Auth account enumeration | Login/reset reveals whether phone/email exists. | Uniform responses and timing-aware handling; rate limits; no direct identity lookup endpoint. |
| Credential stuffing / SMS pumping | Repeated password/OTP attempts incur takeover or spend. | Supabase Auth rate limits, CAPTCHA/abuse controls where appropriate, per-IP/account/device throttles, resend cooldown, spend alerts and OTP quotas. |
| SIM swap / phone takeover | Attacker takes over a phone number. | MFA for privileged roles, verified recovery, notify existing channels, delay/risk review for contact changes, revoke sessions. |
| MFA bypass | AAL1 session calls owner/bursar operation. | Check AAL2 in server and DB operation; test missing/expired factor; recovery separately audited. |
| Invitation theft/replay | Leaked invite grants school membership. | Store token hash, short expiry, intended verified contact, single-use transaction, rate limits and audit. |
| Malicious upload | Executable/polyglot file or oversized document. | Private buckets, signature-based MIME validation, size limits, malware scan, random object keys, no public ACL, signed links. |
| Signed URL leakage | Forwarded link exposes student document. | Very short expiry, fresh authorization before minting, no logs/analytics/referrer leakage, revoke object where possible. |
| SQL/RPC injection | User input changes query or function path. | Parameterised SQL, runtime schemas, no dynamic identifiers from user input, least-privilege RPC grants and security review. |
| RLS bypass / definer bug | SECURITY DEFINER executes with broad privileges. | Minimal definer functions in unexposed schema, empty search_path, fully qualified names, owner-controlled grants, adversarial tests. |
| Catalog exposure | Permission/module catalogue bypasses tenant policy. | RLS enabled; no direct client grants/policies unless explicitly safe; schema audit test. |
| Cross-tenant foreign key | School A record points to School B student/class. | Composite unique keys and composite FKs carrying school_id; negative constraint tests. |
| Audit tampering | Admin edits or deletes event history. | Append-only triggers, no update/delete grants, immutable independent backup and privileged-access alerts. |
| Offline replay | Repeated/forged queued attendance rows. | Per-command idempotency, device/session expiry, server revalidation, version checks and per-row conflict handling. |
| Clock rollback | Device extends 30-day offline period. | Server-issued expiry and signed session, server time on sync, monotonic elapsed-time checks, test clock changes. |
| Data loss / ransomware | Accidental deletion or project compromise. | PITR where available, encrypted independent backups, least privilege, restore drills and incident runbook. |
| Payment spoof/replay | Forged or repeated provider callback creates false credit. | Verify provider signature and transaction with provider; unique event/reference; idempotent posting; reconciliation queue. |
| Ledger imbalance | Client changes amount or posts one-sided entry. | Server-calculated amounts; single transactional posting operation; deferred balance constraint/test; immutable balanced journals. |
| Insider misuse | Staff browses records outside duties. | Least privilege, field-level permissions, access audit, scoped exports, staff offboarding and anomaly review. |
| Platform support abuse | Operator inspects pupil records without school consent. | Platform administrator table is separate from school roles; no standing school-data access; school-approved grant (max 4 hours), read-only, narrow scope, notification, per-read audit and expiry enforcement in RLS. |
| Column-level data leakage | Bursar or teacher reads identity, medical or safeguarding columns from a permitted student row. | Separate identity/medical/safeguarding tables; minimal base student row; column-limited safe views and permission-checking private read functions; no generic students.* DTO. |
| Subscription bypass | School continues writes after read-only/suspension by calling API directly. | Every command function and relevant RLS read policy checks subscription state; no direct DML; read-only and suspended states enforced in database. |
| Export bypass | School or AI tool downloads whole tenant data without approval. | Separate export request/decision/artifact workflow; platform-owner release only; bounded reports/tools; audit every stage; lawful-rights override process. |
| Manual payment fraud | Bursar records fictitious cash/bank payment or self-approves refund. | Pending state with evidence; independent verifier; no self-verification; refund/reversal requires second person and provider-confirmed outcome; balanced immutable journal. |
| Dependency/supply-chain attack | Compromised package or CI action. | Lockfile, dependency audit, pinned action revisions where practical, least-privilege CI token, review dependency changes. |
| Backup compromise | Backup exposes all schools. | Separate credentials/account, encryption, access logging, rotation and restore-only access workflow. |
| Legal/data residency failure | Children's data processed outside permitted safeguards. | DPIA, controller/processor contract, PDPO registration/legal advice, subprocessor inventory, region decision and consent/legal basis review. |

## 14. Later modules — attachment points only

Later modules must reference canonical first-release records and must not create duplicate owners of facts:
- Timetable references academic years, terms, classes, streams, subjects, staff assignments and enrolments.
- Parent portal references guardian/student relationships and explicitly released attendance, marks, report-card and invoice views; not in first release.
- Parent messaging references guardian contact preferences/consent and the central notification queue; not in first release.
- Library, transport, boarding, inventory, behaviour, individual needs, facilities, learning, communications and analytics attach through school membership, module entitlements, audit and versioned outbox events.
- Payroll, supplier accounts and wider accounting require separate approval; the first-release fee ledger must not be mistaken for a complete general ledger/payroll product.

## 15. Phase 1 and later implementation gates

Phase 1 must:
- add the Supabase CLI project structure and local config;
- carry forward migrations 0001–0005 without changing their meaning, then use new forward migrations;
- replace session-setting tenant trust with `auth.uid()` + validated active membership + permission;
- link `public.users` to `auth.users`;
- implement email/phone + password sign-in with no account enumeration; Auth trigger creates the minimal public.users row; Resend email for invitations and the Supabase Send SMS Hook to Africa's Talking for phone verification/reset, with local fake adapters;
- provision the restricted runtime login/role outside committed secrets; prove direct Authenticated Data API INSERT/UPDATE/DELETE fails and only named server-invoked private command functions can write;
- implement platform-admin bootstrap, school-creation request/approval, email invitations, role changes, module switches, support grants, subscription state enforcement, export request/approval and audit through server operations;
- include an automated exposed-schema RLS/grant audit, authenticated direct-write denial tests, private-function grant tests and A/B CRUD isolation tests;
- require two TOTP authenticator factors and AAL2 checks for platform admins, owners and bursars (no end-user recovery-code dependency);
- run only local Supabase and GitHub Actions. Never create, modify or deploy a hosted project.

Phase 2 must prove a real persistent student workflow using only synthetic fixtures, including the seed guard that refuses any database already containing a school. Phases 3–6 remain separate PRs as instructed. Each phase ends with tests and a reviewable PR; stop and wait for Claude/founder review. Never merge.

## 16. Open decisions and implementation cautions

- Pin the Supabase CLI and local Auth version; verify the Send SMS Hook, Send Email Hook, phone recovery OTP behaviour, MFA factor APIs and local test OTP configuration before coding the UI.
- Supabase's [published JavaScript Auth MFA reference](https://supabase.com/docs/reference/javascript/auth-mfa) says recovery codes are not supported for application users; require two TOTP factors and recheck against the exact pinned version before implementation.
- Decide exact two-person platform recovery and owner-transfer support procedure.
- Provision the dedicated runtime login credential out-of-band; no committed migration may contain its password. Verify the login cannot bypass RLS or access tables directly.
- Confirm whether Supabase hosted region/plan, backup/PITR and Storage egress fit Uganda latency, residency and budget; no hosted project is to be created in these phases.
- Confirm Africa's Talking sender-ID eligibility and exact OTP route/prices before any paid onboarding.
- Complete Ugandan legal review for PDPO registration, child data, foreign processing, retention, support access and non-custody payment integration.
- Define the exact field-level restricted-data policy, assessment approval separation and finance approval thresholds before Phase 2/5.
- Confirm R3/R3a subscription timing and exact read-only/suspended allow-list before Phase 1 implementation.
- Confirm the legally compliant full-export operating procedure. D-014 promises no response time; commercial subscription gates must never defeat statutory/data-subject access rights.
- Confirm Resend sender-domain configuration and pricing, and Africa's Talking SMS pricing/sender-ID/OTP route before paid activation.
- Confirm that each school-creation approval, invitation delivery and public.users trigger is tested against duplicate, unverified and replay cases.
- Existing migrations 0001–0005 use custom `app.current_school_id` / `app.current_user_id` settings and are not directly safe for Supabase client sessions. Preserve them as the migration history, then replace the trust model with forward migrations before application access is enabled.
