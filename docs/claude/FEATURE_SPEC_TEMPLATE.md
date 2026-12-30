# Rendo feature specification template

> Copy this file to `docs/specs/<domain>/<feature>.md`. Replace every bracketed prompt. Do not mark a feature implemented until the definition-of-done evidence is recorded.

## Metadata

- Feature:
- Domain:
- Status: planned | specified | in_progress | implemented | verified
- Owner:
- Related issues/PRs:
- Last reviewed:

## 1. Problem and outcomes

### Problem
[Describe the school/user problem. Avoid describing a screen as the problem.]

### Users and roles
[List the actors and their school-level roles.]

### Outcomes
[Measurable outcomes and what is explicitly out of scope.]

## 2. User journeys

[Describe primary and alternative journeys, including mobile/low-bandwidth use.]

## 3. Domain model

| Entity | Purpose | Tenant scope | Important fields |
|---|---|---|---|
| | | | |

### Relationships and invariants
[State cardinality, uniqueness, ownership, retention and validation rules.]

## 4. State machine

| Current state | Action | Actor/capability | Preconditions | Next state | Side effects |
|---|---|---|---|---|---|
| | | | | | |

Include cancellation, rejection, reopening, correction and retry transitions where relevant.

## 5. Permissions and tenant security

| Capability key | Allowed roles | Scope | Sensitive fields | Audit requirement |
|---|---|---|---|---|
| | | | | |

- Trusted tenant-context source:
- Cross-tenant access prevention:
- RLS policy:
- File/export access rules:
- Sensitive-data restrictions:

## 6. API and service contract

| Operation | Input | Output | Authorization | Idempotency | Failure cases |
|---|---|---|---|---|---|
| | | | | | |

Describe transaction boundaries, concurrency control, external providers, job queue behaviour and retry strategy.

## 7. UI requirements

- Routes:
- Main components:
- Search/filter/sort:
- Empty/loading/error states:
- Validation messages:
- Mobile and low-bandwidth behaviour:
- Accessibility:
- Import/export:
- Notifications:

## 8. Database and migration plan

- Tables/columns:
- Foreign keys:
- Unique/check constraints:
- Indexes:
- RLS policies:
- Backfill/compatibility:
- Rollback:
- Retention/deletion:

## 9. Audit and observability

[Specify events, actor/tenant context, correlation IDs, metrics, logs and alerts. Do not log secrets or unnecessary student data.]

## 10. Acceptance criteria

- [ ] Happy path works end-to-end.
- [ ] Invalid and boundary inputs are rejected server-side.
- [ ] Role and object-level authorization are enforced.
- [ ] Cross-tenant read/write attempts are denied.
- [ ] Duplicate and concurrent requests are safe.
- [ ] Partial failures and retries are observable and recoverable.
- [ ] Audit events are recorded for consequential actions.
- [ ] Responsive/mobile and low-bandwidth states are usable.
- [ ] Relevant reports/imports/exports are correct.
- [ ] Documentation is updated.

## 11. Test plan

| Test level | Scenario | Expected result |
|---|---|---|
| Unit | | |
| Integration | | |
| RLS/security | Cross-tenant operation | Denied |
| Concurrency | | |
| E2E | | |

## 12. Implementation checklist

- [ ] Inspect existing code and git status.
- [ ] Migration and typed schema.
- [ ] Domain/service logic.
- [ ] Server authorization and tenant context.
- [ ] UI implementation.
- [ ] Tests.
- [ ] Documentation and feature ledger.
- [ ] Format, lint, typecheck, tests and build.
- [ ] Review migration and deployment impact.

## 13. Evidence and known gaps

- Files changed:
- Commands run and exact results:
- CI run:
- Migration verification:
- Known limitations:
- Follow-up work:
