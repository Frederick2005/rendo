# Authenticator recovery runbook

Rendo Phase 1a does not issue Supabase TOTP recovery codes and does not expose an in-app factor-removal endpoint. This is deliberate: a password-only session must not be able to remove an existing authenticator or add a replacement to a privileged account.

## User still has one verified authenticator

1. Sign in with email/phone and password.
2. Complete the challenge using the remaining verified authenticator.
3. Open Account Security.
4. Enrol a replacement authenticator. The server requires AAL2 before adding a factor when at least one verified factor already exists.
5. Verify the new factor, confirm two factors are listed as verified, and refresh the database MFA attestation.

## User has lost every authenticator

1. Do not disable MFA or use signup metadata to restore access.
2. Verify the person's identity through the school's documented identity-verification process. For a platform administrator or school owner, require two independent approvers.
3. A designated database/security operator performs the Supabase Auth factor recovery through the restricted administrative channel. Never use a browser-exposed service-role key or share a secret with the user.
4. Record the recovery action, target Auth user ID, approvers, reason and timestamp in the restricted security/audit record.
5. Require the user to reset their password if compromise is suspected, then sign in and enrol two new independent authenticators.
6. Verify the new factors and confirm that the database MFA attestation is current before restoring privileged access.

## Controls

- No direct factor-removal API is exposed by the Phase 1a web server.
- Additional factor enrollment requires AAL2 once any verified factor exists.
- A password-recovery session can only update the password or sign out; it cannot call school commands or MFA management endpoints.
- Never bypass the two-factor gate for platform administrators, school owners or bursars.
- The administrative factor-recovery procedure and audit evidence must be reviewed before production onboarding.
