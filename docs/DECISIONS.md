# Decision register

## Accepted
- D-001 Product: Rendo (formerly working name SchoolOS), company Mathyra Technologies Ltd; first market Mbarara, Uganda; Africa ambition.
- D-002 Architecture: modular monolith; no microservices initially.
- D-003 Stack direction: TypeScript, React, TanStack Start/Router, Vite, Tailwind, shadcn/ui.
- D-004 Data: PostgreSQL system of record, Drizzle and SQL migrations; provider-independent core; RLS mandatory.
- D-005 Tenancy: school is initial tenant; users can belong to multiple schools; roles are school-scoped.
- D-006 Security: maximum practical protection using primary DB, HA, cross-region DR, PITR and immutable independent backups.
- D-007 School funds: Mathyra never holds school fee money; provider settles to school; Rendo reconciles verified events.
- D-008 AI: extraction produces drafts; human approval before official record changes.
- D-009 Delivery: Uganda-first, mobile-first, low-bandwidth, offline-aware; core modules before advanced modules.

## Open — record before production decision
- O-001 Auth provider: secure sessions, MFA, recovery, social sign-in, cost, data location, portability.
- O-002 PostgreSQL host: RLS, PITR, backups, HA, region, pooling, restore, cost and portability.
- O-003 App hosting/object storage/backup region and residency.
- O-004 Job runner: choose based on actual MVP needs.
- O-005 Payment provider: direct school settlement, merchant onboarding, webhooks, fees, refunds and local regulatory fit.
- O-006 Messaging providers: Uganda delivery, pricing, sender requirements, consent and reliability.
- O-007 EMIS/UNEB: obtain official specs, credentials, approval and test environment before claiming integration.

For each new ADR include ID/date/status, context, options, decision/reasons, security/privacy impact, cost/operations impact and revisit trigger.

## Accepted 2026-12-28
- D-010 The product is named Rendo. Repository: private, named `rendo`.
- D-011 One set of five stages (`ROADMAP.md`) replaces earlier phase numbering.
- D-012 Fee accounting uses an immutable double-entry ledger from the first finance release (rule R12).
- D-013 Modules are switched on per school; the server and database enforce it, not only the menu.

## Proposed, not yet accepted
- P-001 Better Auth for sign-in only; Rendo's own tables hold memberships, roles and permissions.
- P-002 Offline screens run on the device with local storage and a sync interface; record IDs can be created on the device and rows carry a version.
- P-003 Choose the production database host before the pilot, after speed tests from Uganda and legal advice. Neon and Supabase listed no African region on 2026-12-28.
- P-004 Pilot backups: point-in-time restore, daily encrypted copy with a second provider, monthly restore test. Would revise D-006 targets until scale justifies them.

## Founder decisions, 2026-12-28
- D-014 Full data export is released only with the platform owner's approval, with no promised response time. This replaces the 7-day default noted under rule R3. Risk, not yet reviewed by a lawyer: withholding a school's data, especially over non-payment, may breach the Data Protection and Privacy Act 2019 or the school contract. Revisit before the pilot.
- D-015 The first release supports nursery/primary and secondary (S1-S6).
- D-016 Staff sign in with a phone number or an email address, plus a password. Text messages only for verification and password reset.
- D-017 The code is written by the founder and Claude only. Every change goes through a pull request with automated checks, as there is no second developer to review it.

## Engineering decisions, 2026-12-31
- D-018 Global account tables (`users`, `user_auth_identities`) are under row-level security: a school sees its own members, a person sees their own record, and everything else is denied. Account creation and sign-in lookup will need a narrow privileged path, to be designed with authentication.
