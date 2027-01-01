# Consolidated Phase 1 — Temporary hosted Supabase test authorization

**Authorization:** On 1 January 2027, the product owner explicitly authorized creating a temporary hosted Supabase project for Phase 1 integration testing, overriding the earlier Phase 1a instruction that restricted testing to local Supabase only.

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

Claude is asked to supervise the consolidated Phase 1 implementation and hosted integration testing against the approved design and security requirements. Claude should independently review migration safety, grants, RLS, Auth flows, MFA, server-only operations, module entitlements, subscription/payment lifecycle, support-access controls, full-export approval, demo read APIs, test coverage, and any differences between local CI and hosted Supabase. Claude should flag issues and request changes rather than approving insecure shortcuts. The owner will review Claude's audit before any merge.

This authorization changes only the environment restriction for temporary hosted testing. It does **not** authorize production use, paid upgrades, real data, merging the PR, or deleting the project without a final check.


## Seed and hosted security-test evidence

The founder later authorised moving the five-school synthetic seed into Phase 1 and consolidating Phase 1a and Phase 1b into the existing PR #15. The project now contains:
- Rendo Demo: Lakeview Academy — 500 fictional learners
- Rendo Demo: Greenhill School — 750 fictional learners
- Rendo Demo: Bright Future College — 1,000 fictional learners
- Rendo Demo: Kigezi Valley School — 1,250 fictional learners
- Rendo Demo: Sunrise Comprehensive — 1,500 fictional learners

**Verified total: 5 schools and 5,000 learners.** A separate hosted query confirmed unique student numbers and admission numbers for every learner and one enrolment per learner. No real people or school records were loaded.

Migrations through `20261231234007` have been applied. The duplicate idempotent `trusted_auth_claim_context` history entry is mirrored in the local CLI migration set. The Phase 1a security SQL test completed successfully after the final privilege changes. The read-only demo RPCs also returned five schools and 5,000 learners, pagination returned the requested learner page, and anonymous direct reads were RLS-limited to the synthetic demo schools. The demo functions use invoker permissions, and the security advisor still returns zero lints. Its test data was rolled back; verification confirmed zero test Auth users, invitations or school-creation requests remained. Supabase security advisor returned zero lints.

Local Supabase reset/CI and application build/type/lint checks remain mandatory and are not claimed as passed until CI reports them. Real email/SMS delivery, real TOTP enrollment, authenticated learner write operations and a browser-level app connection remain unverified. The UI now has a server-side PostgREST adapter and a one-command local Supabase demo runner; local CI is the reproducibility gate.
