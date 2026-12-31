# Phase 1a — Temporary hosted Supabase test authorization

**Authorization:** On 1 January 2027, the product owner explicitly authorized creating a temporary hosted Supabase project for Phase 1a integration testing, overriding the earlier Phase 1a instruction that restricted testing to local Supabase only.

## Temporary project

- Name: Rendo Test
- Project reference: `ckodywcfxyoubdqtdhmt`
- Region: `eu-west-1` (Ireland)
- Organization: `gceekqhpotxqktwyywzo`
- Creation-time quoted project cost: **$0/month**.
- Current status at creation verification: `ACTIVE_HEALTHY`.

## Scope and safeguards

- Use fake/test data only. Never upload real student, staff, parent, school, identity, medical, safeguarding, or financial data.
- Do not enable paid plans, add-ons, custom domains, or paid third-party services.
- Never commit, print, paste into GitHub, or expose database passwords, access tokens, service-role/secret keys, or other credentials. Do not put secrets in browser-visible environment variables.
- Keep local Supabase + GitHub Actions tests. Hosted testing supplements them; it does not replace reproducible CI.
- Do not treat this temporary project as production or connect real users/schools.
- Before deletion, confirm all required test evidence is preserved in the PR and no production dependency points to this project. Then obtain the owner's explicit confirmation before irreversible deletion.

## Claude supervision request

Claude is asked to supervise the Phase 1a implementation and hosted integration testing against the approved design and security requirements. Claude should independently review migration safety, grants, RLS, Auth flows, MFA, server-only operations, test coverage, and any differences between local CI and hosted Supabase. Claude should flag issues and request changes rather than approving insecure shortcuts. The owner will review Claude's audit before any merge.

This authorization changes only the environment restriction for temporary hosted testing. It does **not** authorize production use, paid upgrades, real data, merging the PR, or deleting the project without a final check.
