# Platform administrator bootstrap runbook

**Use only for the initial, out-of-band platform administrator bootstrap or a formally approved replacement.** Application roles cannot insert, update or delete `public.platform_admins`. Never bootstrap a platform administrator through signup metadata, a browser request or a normal school command.

## Two-person process

1. Verify the target operator's identity and create/verify their Supabase Auth account through the approved process.
2. A first independent operator (creator) records the target Auth user ID.
3. A second independent operator (approver) verifies the target and explicitly approves the grant through the organisation's controlled out-of-band procedure.
4. The database administrator connects through the restricted administrative channel and applies the SQL below in one transaction. The creator and approver must be different Auth users, and neither may be the target. Database CHECK constraints enforce these distinctions.
5. Insert a platform audit event in the same transaction. Preserve the approval evidence in the controlled company record system, not in Git.
6. The new administrator must enrol two independent TOTP authenticators and complete an AAL2 sign-in before platform approval commands become available.
7. Review the audit event and verify the administrator can perform only the intended platform operations.

## Grant template

Replace all three UUID placeholders with verified Auth user IDs. Do not commit actual IDs or credentials.

```sql
BEGIN;

INSERT INTO public.platform_admins (
  auth_user_id,
  created_by_auth_user_id,
  approved_by_auth_user_id
)
VALUES (
  '<target-auth-user-uuid>',
  '<independent-creator-auth-user-uuid>',
  '<independent-approver-auth-user-uuid>'
);

INSERT INTO public.platform_audit_events (
  actor_auth_user_id,
  action,
  resource_type,
  resource_id,
  outcome,
  metadata
)
VALUES (
  '<independent-approver-auth-user-uuid>',
  'platform_admin.bootstrap.approved',
  'platform_admin',
  '<target-auth-user-uuid>',
  'success',
  jsonb_build_object(
    'created_by_auth_user_id', '<independent-creator-auth-user-uuid>',
    'approval_method', 'documented_out_of_band_two_person_approval'
  )
);

COMMIT;
```

A constraint violation means the target, creator and approver are not three distinct identities; do not bypass or disable the constraints.

## Revocation template

Revocation is also an out-of-band database-admin action and must be audited with a reason.

```sql
BEGIN;

UPDATE public.platform_admins
SET status = 'disabled'
WHERE auth_user_id = '<target-auth-user-uuid>'
  AND status = 'active';

INSERT INTO public.platform_audit_events (
  actor_auth_user_id,
  action,
  resource_type,
  resource_id,
  outcome,
  metadata
)
VALUES (
  '<independent-approver-auth-user-uuid>',
  'platform_admin.revoked',
  'platform_admin',
  '<target-auth-user-uuid>',
  'success',
  jsonb_build_object('reason', '<documented-revocation-reason>')
);

COMMIT;
```

## Controls

- `anon`, `authenticated`, `rendo_runtime` and `rendo_function_owner` have no platform-admin write path.
- `raw_user_meta_data` and `raw_app_meta_data` never grant platform access.
- The table enforces distinct target/creator/approver Auth identities.
- The bootstrap is not an application API and must never be exposed through PostgREST.
- Keep the SQL execution record and independent approval evidence under restricted company access.
