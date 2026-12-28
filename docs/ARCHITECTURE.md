# Architecture

## Decision
Build a **modular monolith**: one deployable application with clear domain modules and internal contracts. This suits a small, bootstrapped team. Do not start with microservices, Kubernetes or event streaming without measured need.

## Stack direction
- TypeScript strict; React + TanStack Start/Router; Vite.
- Tailwind CSS + shadcn/ui; TanStack Table/Form when useful.
- PostgreSQL system of record; Drizzle ORM and committed SQL migrations.
- Server-side sessions/authentication; application authorization plus PostgreSQL RLS.
- Private object storage behind an adapter.
- Background job abstraction for imports, reports and notifications.
- GitHub Actions for quality gates.
- Keep providers replaceable; do not scatter vendor SDK calls through domain logic.

## Layers
1. Presentation: routes, layouts, forms, tables.
2. Application: use cases, validation, authorization orchestration, transactions.
3. Domain: school, student, attendance, assessment, finance rules.
4. Infrastructure: database, storage, payments, messaging, AI, jobs.
5. Operations: migrations, backups, observability, CI/CD and secrets.

Routes should be thin. Business rules belong in domain/application services.

## Suggested layout
```text
src/
  routes/
  components/{ui,shared}/
  modules/{identity,schools,academics,students,staff,attendance,assessments,finance,reporting,audit}/
  server/{auth,authorization,db,storage,jobs,integrations,observability}/
  shared/{schemas,types,constants}/
db/{schema,migrations,policies,seeds}/
tests/{unit,integration,security,e2e}/
```
Adapt to framework conventions without weakening boundaries.

## Request lifecycle
Resolve server session; resolve school context from a real membership; verify active membership; check permission; set transaction-scoped tenant context; execute use case; let RLS independently enforce row boundaries; write audit event; return minimum required data. A school ID in a URL or payload is not proof of membership.

## Scale direction
Long-term design target: 10,000+ schools and roughly 8–10 million learners; this is not a launch-day performance claim. Start with managed PostgreSQL, pooling, indexes, pagination and bounded queries. Put files in object storage. Add jobs, replicas, caching or partitioning only when metrics justify them. Load test realistic tenant distributions before expansion.

Model campuses as subordinate to a school initially. Keep country-specific currency, timezone, academic conventions and regulatory configuration explicit rather than hard-coded.
