# Student and guardian portal access policy

**Status:** pure portal access decision rules implemented with unit tests. Authentication, relationship verification, persistent preferences, portal routes and server-side enforcement remain unimplemented.

## Default sharing rules

- Every resource is school-scoped; the caller must already be an authenticated member of that school.
- Draft and restricted resources are not exposed through ordinary portals.
- Guardian access requires an active verified guardian-to-learner relationship for the same school. Pending, missing or revoked links deny access.
- Learners can view only their own published, ordinary portal resources.
- Ordinary student/guardian portals may expose published attendance summaries, results, report cards and assignments. Guardians may additionally see invoices and fee balances.
- Behaviour cases, individual support plans and medical records are excluded from ordinary portal access.
- School announcements without a learner link are available only within the authenticated school.

## Production requirements

- Derive actor identity and school membership from a verified server session; never accept actor, school or learner IDs as authorization evidence from the browser.
- Verify guardian relationships through an explicit school-controlled process and retain verification/revocation history.
- Enforce the policy in every server operation, query, export, attachment download and notification.
- Add per-school and per-guardian visibility settings only as an explicit, auditable policy layer; never widen access by default.
- Ensure a guardian with multiple linked learners sees only the records for verified relationships.
- Provide access logs and safe account recovery/revocation when guardianship changes.
- Keep restricted safeguarding, behaviour, medical and individual support records out of ordinary portal search and analytics.

Tests still required: real session integration, guardian relationship lifecycle, multiple schools and learners, attachment authorization, visibility overrides, revoked links and cross-tenant query tests.
