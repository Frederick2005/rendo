# ADR-001: PostgreSQL core tenant foundation

- **Status:** Implemented as an initial schema migration; provider and production deployment decisions remain open.
- **Date:** 30 December 2026
- **Scope:** Stage 2 core identity references, school tenancy, membership, RBAC, module entitlements, audit and event infrastructure.

## Context

Rendo's approved architecture selects PostgreSQL as the system of record, Drizzle with committed SQL migrations, a modular monolith, server-side authorization and PostgreSQL RLS. The auth provider and PostgreSQL host are deliberately open decisions. The schema must not bind domain ownership to a hosted auth vendor.

## Decision

Add `db/migrations/0001_core_tenant_foundation.sql` as the first provider-neutral PostgreSQL migration.

It establishes:
- Global user records and a separate external-auth identity mapping.
- Schools and school-scoped memberships.
- School-scoped roles, a global permission catalogue, role permissions and membership-role assignments.
- A global module catalogue and school-specific module switches/settings.
- School settings.
- Append-only school audit events.
- Transactional outbox events and idempotent consumer records.
- Tenant-scoped idempotency records for retried commands and callbacks.
- Transaction-local tenant/user context helper functions and RLS policies on school-owned tables.

Tenant-owned records carry `school_id`; composite foreign keys on role assignments prevent cross-school role references. The RLS policy compares each row's school to `app.current_school_id`. Missing context returns no tenant rows. The server must set the context transaction-locally only after authenticating the actor and validating active membership. RLS supplements, and does not replace, application permission checks.

## Deliberately not decided or included

- No auth vendor, password hashing, session implementation, MFA provider or social-login integration is selected.
- No production database host, region, connection pooler or credentials are selected.
- No payment provider or custody of school funds is introduced.
- No student, staff, attendance, assessment or finance operational records are created yet.
- No production grants or login roles are created by the migration. Deployment must provision a least-privilege runtime role that does not own tables and cannot bypass RLS.
- Drizzle package wiring and typed schema definitions are a follow-on implementation step; SQL migrations remain authoritative.

## Security and privacy impact

- Global identity tables are server-only and are not tenant-scoped. Browser clients must never receive direct database credentials or access to these tables.
- Every tenant-scoped table has RLS enabled. The application must use a single transaction for setting tenant context and executing a tenant query; session-level tenant settings are forbidden because pooled connections can leak context.
- The runtime role must not own tables, be a superuser, or have BYPASSRLS. Validate this in deployment configuration.
- Audit events reject UPDATE and DELETE. Runtime grants must also deny TRUNCATE and schema/DDL privileges.
- Audit metadata must not contain passwords, access tokens, raw identity documents or unnecessary learner details.
- The migration is not production-ready until RLS is tested using the actual non-owner runtime role and cross-tenant read/write tests pass.

## Operational impact

- Migration is provider-neutral PostgreSQL and uses UUID identifiers.
- The host must support PostgreSQL features used here, including generated columns, partial indexes, RLS and `gen_random_uuid()`.
- Backups, point-in-time recovery, pooling, restore tests and production monitoring remain Stage 4 requirements.
- The migration has not been run against a live or local database in this change. No database credentials were available or used.

## Follow-up

1. Add Drizzle configuration and typed schema without duplicating or contradicting SQL.
2. Add integration tests that run migrations against a disposable PostgreSQL instance.
3. Create a non-owner runtime role in deployment infrastructure and test missing-context and cross-school denial.
4. Implement trusted server transaction wrapper: authenticate -> resolve membership -> set transaction-local context -> authorize -> execute -> audit.
5. Add onboarding transaction for school, initial owner membership, owner role, permission grants and core module switches.
6. Add provider decision ADR only after cost, Uganda latency, region, RLS, PITR, backup and restore evaluation.
