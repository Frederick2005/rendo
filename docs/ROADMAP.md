# Roadmap

Rendo is delivered in six implementation phases, each in its own pull request. Phase 0 is a documentation-only design gate and is not an implementation phase. Start each phase from the latest `main`, open the PR, stop, and wait for Claude's audit and the founder's approval. Never merge your own PR. A phase is complete only when its acceptance tests pass and its documentation/status is updated.

| Phase | Scope | Done when |
|---|---|---|
| 0 — Design (documents only) | Supabase first-release architecture, data model, role/action permissions, authentication and tenancy, Storage, operations, offline attendance, audit, backups/recovery, threat model, decisions and corrected research notes. | Claude and founder approve the design. No code, SQL, dependency or configuration changes. |
| 1 — Secure foundation and sign-in | Supabase CLI/local stack; carry forward db migrations 0001–0005 without changing their meaning; Auth linkage; multi-school identity; database-validated membership/permissions; least-privilege runtime role and write functions; school creation approval, invitations, roles, module switches, subscriptions, support grants, audit and security tests. | Fresh local Supabase applies all migrations; tests prove School A cannot read, insert, update or delete School B data through direct API or server operations; exposed-schema RLS/grant and browser-secret tests pass. |
| 2 — First complete feature | Persistent student registration, search/detail, database-generated student number, guardian links, enrolment, private staff-uploaded documents and printable ID cards. Seed five fictional Ugandan schools with the approved 2027 academic data. | A seeded fictional school can sign in, register a learner, save it, find it again and print the ID card. Seed refuses to run if any school already exists. |
| 3 — Staff and academic setup | Staff profiles/employment records/documents; academic years/terms, classes, streams, subjects and teacher assignments; role-aware workflows. | Synthetic school can set up staff and a complete academic structure with permissions, audit and tests. |
| 4 — Attendance, including offline capture | Online attendance registers, offline device sessions and local queue, versioned/idempotent sync, conflict resolution, corrections and approvals. | Offline limit, clock-change, revocation, conflict and cross-school tests pass; no silent overwrite. |
| 5 — Marks, approval and report cards | Grading scales, assessments, marks entry, moderation/approval, publication snapshots and report card templates/runs/PDFs. | Teacher cannot approve own restricted batch; approved results and generated report snapshots are reproducible and immutable. |
| 6 — Fees, receipts and immutable double-entry ledger | Fee structures, invoices, opening balances, discounts/bursaries, payment plans, cash/bank-slip/provider-style payment recording, evidence, receipts, reconciliation, refunds/reversals and double-entry ledger. | Every posting balances; manual payment evidence and approvals are auditable; refunds cannot be self-approved; Rendo never holds school funds. |

## First-release boundary

The first release comprises school setup, students, admissions, staff, academic structure/classes, attendance, marks/report cards and fees. Timetables, parent portal and parent messaging are not in the first release. Later modules attach to the canonical school, student, guardian, staff, class, academic period, permission, audit and event records; they do not create duplicate sources of truth.

## Before real pupil data or live payments

Complete Ugandan legal review, Data Protection and Privacy Office requirements, school controller/processor agreements, DPIA, child-data basis and consent, cross-border processing and hosting-region review, incident/breach runbook, payment-system licensing opinion, provider terms, and tested HA/PITR/cross-region recovery plus encrypted independent backups. No hosted Supabase project may be created, changed or deployed during Phases 0–6 until separately authorised.
