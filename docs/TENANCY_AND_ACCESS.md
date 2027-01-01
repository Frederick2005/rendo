# Tenant isolation and authorization

A cross-school data leak is a release-blocking defect.

## Model
- A school is the initial tenant.
- User identity is global; users can belong to multiple schools.
- `school_memberships` links user to school and has active/suspended status.
- Roles and permissions are scoped to a membership.
- Campuses are subordinate to schools initially.
- Mathyra support operators are separate from school users; support access is not blanket permission to inspect learner records.

## Ownership
Every school-owned row must have non-null `school_id`, or a documented ownership path with equivalent enforcement. Examples: students, guardians/relationships, enrollments, classes, attendance, assessments, marks, fee structures, invoices, receipts, staff assignments, files and school settings. Avoid cross-tenant references; use composite foreign keys where practical.

## Authorization
Use permission checks, not scattered role-name comparisons. Example permissions: `students.read/create/update/archive`, `attendance.read/record/correct`, `marks.enter/approve`, `reports.publish/export`, `finance.read/fees.configure/receipts.issue/finance.reverse`, `staff.manage`, `memberships.manage`, `audit.read`. Refine to real workflows.

## Mandatory enforcement
1. Server-side application authorization.
2. PostgreSQL RLS on tenant-owned tables.
3. Automated tests for both layers.

UI hiding is not security. RLS must deny when tenant context is missing or invalid. Establish tenant context using trusted server code after membership verification, transaction-locally to avoid pooled-connection leakage. Clients must not set trusted context.

## Special access
Support access must be least-privilege, time-bound, purpose-bound, approved and audited. Emergency access requires reason, expiry, alert and review. No hidden universal support account. Parent access later must be restricted to verified linked children.

## Security test matrix
Test permitted School A access; denial of School B read/write/inference; no membership; suspended membership; read-only mutation; missing context; forged school ID; RLS denial when app checks are bypassed; pooled connection reuse without tenant leakage.


## Phase 1a trusted identity implementation

The semantic rule remains D-020: the authenticated Supabase Auth user is the only identity source. The current restricted function-owner role has no `auth` schema access, so the server verifies the access token against Supabase Auth and copies only the verified JWT subject and AAL into transaction-local PostgreSQL settings. `app_private.current_auth_uid()` reads that subject. The browser cannot set these values, and no authorization decision uses `user_metadata`.

The server uses the restricted `rendo_server_login` to enter `rendo_runtime` with `SET LOCAL ROLE` inside each explicit transaction. The runtime has no direct table grants; command functions enforce membership, permissions, MFA and tenant scope. The current web adapter keeps access/refresh tokens in an encrypted HttpOnly cookie and sends no database credentials to the browser.
