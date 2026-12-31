# Status

Last updated: 1 January 2027

## Current delivery plan
The founder has replaced the former five-stage roadmap with six implementation phases plus a documents-only Phase 0. Each phase is a separate pull request. Stop after each PR for Claude/founder audit. Never merge. Phase 0 changes documents only.

- [x] Phase 0 design drafted in `docs/design/SUPABASE_DESIGN.md` (review PR pending).
- [ ] Phase 0 accepted by Claude/founder.
- [ ] Phase 1: Supabase CLI/local stack, migrations 0001–0005 preserved in meaning, Supabase Auth linkage, membership/permission RLS, server operations and tenant-isolation tests.
- [ ] Phase 2: persistent student registration, search and ID-card workflow plus guarded synthetic seed.
- [ ] Phase 3: staff and academic setup.
- [ ] Phase 4: attendance including offline capture.
- [ ] Phase 5: marks approval and report cards.
- [ ] Phase 6: fees, receipts and immutable double-entry ledger.

## Current implementation baseline (historical main snapshot)
The existing application and database work is a preview/foundation, not a production ERP. The web screens still use temporary sample data and do not have live school persistence or authentication. Existing SQL migrations 0001–0005 are provider-neutral PostgreSQL and use custom `app.current_school_id` / `app.current_user_id` session settings; they are not safe to expose directly to Supabase browser clients. Phase 1 must preserve their meaning and add forward migrations to establish the Supabase Auth UID + active membership + permission model.

Existing domain modules, student ID allocation, academic structure and tenant tests are documented in the historical implementation docs. Their presence does not mean a complete production workflow is implemented. No hosted Supabase project is to be created or changed during the current phases.

## Verification
This Phase 0 PR is documentation-only. No application build, database migration, Supabase local stack, or test command has been run for the documentation changes. GitHub Actions results must be checked after PR creation. Do not describe Phase 0 as accepted until Claude/founder review.
