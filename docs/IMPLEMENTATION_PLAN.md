> **Historical plan — superseded.** This file predates decision D-004 (Supabase backend; SQL migrations authoritative), the founder's Phase 1a/1b split in D-025, the temporary test exception in D-026 and the Phase 1a seed timing in D-027. Follow `docs/ROADMAP.md`, `CLAUDE.md`, `AGENTS.md` and `docs/PHASE_1A_SECURITY_IMPLEMENTATION.md` for current implementation instructions. Do not add Drizzle or the old unsplit Phase 1 scope.

> Superseded numbering: stages are now defined in `ROADMAP.md`. The phase notes below remain useful detail.

# Implementation plan — clean GitHub repository

Do not skip phases. Complete a phase and acceptance tests before moving on.

## Phase 0 — inspect and plan
Inspect repo, Git status, default branch, existing files, Node/package manager and docs. Confirm framework/version compatibility. Propose scaffold and dependencies. Preserve all existing work.
**Deliverable:** concise plan, assumptions and unresolved decisions.

## Phase 1 — repository foundation
Create TanStack Start + React + Vite + strict TypeScript; Tailwind/shadcn foundation; formatting/lint; runtime pin; `.gitignore`, `.editorconfig`, `.env.example`; secret-free health route; GitHub Actions for install/lint/typecheck/tests/build; basic Rendo shell; setup README.
**Acceptance:** fresh clone installs/runs using documented commands; CI passes; no secrets.

## Phase 2 — database foundation
Choose PostgreSQL host through O-002. Add Drizzle, migration workflow and CI migration validation. Create users/provider identity mapping, schools, memberships, roles, permissions, role_permissions, membership_roles and audit_events. Add transaction-scoped tenant context and RLS. Add synthetic seeds and integration tests.
**Acceptance:** clean migrations; School A cannot read/write School B; missing context denies; pooled-connection reuse tests pass. No real student data.

## Phase 3 — authentication and onboarding
Decide auth provider (O-001); implement secure server sessions, school creation, invitations, school selection, permission checks, revocation and audit for membership/role changes.
**Acceptance:** unauthorized/suspended users denied; role changes audited; no privileged key in browser.

## Phase 4 — academic structure
Academic years, terms, classes, streams, subjects; permissions, constraints, RLS, audit and tests.

## Phase 5 — student and staff
Admissions, profiles, guardians/contacts, enrollment history, staff directory. Build validated CSV import templates before complex AI extraction.

## Phase 6 — attendance and assessments
Attendance/corrections, assessment setup, marks entry, approval and report cards with audit and export.

## Phase 7 — finance
Fee catalogue, charges, invoices, payment intents, verified provider events, allocations, receipts, reversals and reconciliation. Use provider sandbox. Never hold school funds.

## Phase 8 — reporting and pilot hardening
Dashboards, exports, guided onboarding, migration workflow, large synthetic-school performance tests, security review, restore test, incident runbook, training and support materials.

## Phase 9 — controlled Mbarara pilot
Begin with a small number of partner schools only after contracts, privacy controls, security checks, backups and support are ready. Measure task time, support load, import quality and feedback. Do not sell faster than reliability/support can sustain.

## Agent rules
One phase at a time. Track checklist and genuine completion. Do not silently choose vendors or change accepted decisions. Ask before paid service activation, production deploy, destructive DB action or real personal data use.
