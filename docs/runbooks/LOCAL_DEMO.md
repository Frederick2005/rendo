# Local Rendo demo

The local demo uses the real local Supabase database. It does not load frontend sample records.

## Requirements

- Node.js 22.12.x
- pnpm 10.28.x
- Supabase CLI 2.81.3
- Docker Desktop running

## Start

From the repository root:

```bash
pnpm install --frozen-lockfile
pnpm dev:demo
```

The script starts the local Supabase stack if needed, reads only its API URL and public publishable/anon key, and starts the TanStack Start app on port 3000. It does not import the service-role key or database credentials into the web process.

Open `http://localhost:3000`. The workspace loads the five seeded demo schools and the selected school's student records through the server-side Supabase Data API adapter.

## Demo data

- Bright Future College: 1,000 learners
- Greenhill School: 750 learners
- Kigezi Valley School: 1,250 learners
- Lakeview Academy: 500 learners
- Sunrise Comprehensive: 1,500 learners

All records are synthetic. The public demo is read-only. The dashboard and student directory use database results; modules without a persisted workflow show an explicit not-connected state rather than fictional records.

## Stop

In another terminal, run:

```bash
supabase stop --no-backup
```

Do not add a service-role key, database password or session secret to a browser environment variable.
