import { createHash, randomBytes } from 'node:crypto'
import type { AuthContext } from './auth/auth-context.server'
import { withRendoRuntime, type RuntimeTransaction } from './db.server'
import { listVerifiedTotpFactorCount } from './auth/supabase-auth.server'

async function maybeRefreshMfaAttestation(
  transaction: RuntimeTransaction,
  context: AuthContext,
  requireTwoFactors = false,
) {
  if (context.claims.aal !== 'aal2') {
    if (requireTwoFactors) throw new Error('Complete two-factor sign-in before continuing')
    return
  }

  const count = await listVerifiedTotpFactorCount(context.session.accessToken)
  if (count < 2) {
    if (requireTwoFactors) {
      throw new Error('Register and verify two authenticator apps before continuing')
    }
    return
  }

  await transaction.unsafe(
    'SELECT app_private.record_mfa_factor_attestation($1::smallint)',
    [count],
  )
}

function firstString(
  rows: Record<string, unknown>[],
  field: string,
): string {
  const value = rows[0]?.[field]
  if (typeof value !== 'string') {
    throw new Error('The requested operation could not be completed')
  }
  return value
}

export async function requestSchoolCreation(
  context: AuthContext,
  input: { slug: string; name: string; district?: string | null },
) {
  return withRendoRuntime(context, null, async (transaction) => {
    const rows = await transaction.unsafe(
      'SELECT app_private.request_school_creation($1, $2, $3) AS request_id',
      [input.slug, input.name, input.district ?? null],
    )
    return { requestId: firstString(rows, 'request_id') }
  })
}

export async function approveSchoolCreation(
  context: AuthContext,
  requestId: string,
) {
  const factorCount = await listVerifiedTotpFactorCount(context.session.accessToken)
  if (context.claims.aal !== 'aal2' || factorCount < 2) {
    throw new Error('Platform approval requires AAL2 and two verified TOTP authenticators')
  }

  return withRendoRuntime(context, null, async (transaction) => {
    await transaction.unsafe(
      'SELECT app_private.record_mfa_factor_attestation($1::smallint)',
      [factorCount],
    )
    const rows = await transaction.unsafe(
      'SELECT app_private.approve_school_creation($1::uuid) AS school_id',
      [requestId],
    )
    return { schoolId: firstString(rows, 'school_id') }
  })
}

export async function createSchoolInvitation(
  context: AuthContext,
  input: {
    schoolId: string
    contactType: 'email' | 'phone'
    contactValue: string
    roleKey: string
  },
) {
  const token = randomBytes(32).toString('base64url')
  const tokenHash = createHash('sha256').update(token, 'utf8').digest()
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000)
  const factorCount =
    context.claims.aal === 'aal2'
      ? await listVerifiedTotpFactorCount(context.session.accessToken)
      : 0

  const result = await withRendoRuntime(
    context,
    input.schoolId,
    async (transaction) => {
      if (factorCount >= 2) {
        await transaction.unsafe(
          'SELECT app_private.record_mfa_factor_attestation($1::smallint)',
          [factorCount],
        )
      }
      const rows = await transaction.unsafe(
        'SELECT app_private.create_school_invitation($1::uuid, $2, $3, $4, $5, $6::timestamptz) AS invitation_id',
        [
          input.schoolId,
          input.contactType,
          input.contactValue,
          input.roleKey,
          tokenHash,
          expiresAt,
        ],
      )
      return { invitationId: firstString(rows, 'invitation_id') }
    },
  )

  // The raw token is returned only once. Only its SHA-256 digest is stored.
  // Phone invitations are shared out-of-band; this endpoint never sends SMS.
  return { ...result, token, expiresAt: expiresAt.toISOString() }
}

export async function acceptSchoolInvitation(
  context: AuthContext,
  input: { invitationId: string; token: string },
) {
  const factorCount =
    context.claims.aal === 'aal2'
      ? await listVerifiedTotpFactorCount(context.session.accessToken)
      : 0

  return withRendoRuntime(context, null, async (transaction) => {
    if (factorCount >= 2) {
      await transaction.unsafe(
        'SELECT app_private.record_mfa_factor_attestation($1::smallint)',
        [factorCount],
      )
    }
    const rows = await transaction.unsafe(
      'SELECT app_private.accept_school_invitation($1::uuid, $2) AS membership_id',
      [input.invitationId, input.token],
    )
    return { membershipId: firstString(rows, 'membership_id') }
  })
}

export async function changeMemberRole(
  context: AuthContext,
  input: { schoolId: string; membershipId: string; roleKey: string },
) {
  const factorCount =
    context.claims.aal === 'aal2'
      ? await listVerifiedTotpFactorCount(context.session.accessToken)
      : 0

  await withRendoRuntime(context, input.schoolId, async (transaction) => {
    if (factorCount >= 2) {
      await transaction.unsafe(
        'SELECT app_private.record_mfa_factor_attestation($1::smallint)',
        [factorCount],
      )
    }
    await transaction.unsafe(
      'SELECT app_private.change_member_role($1::uuid, $2::uuid, $3)',
      [input.schoolId, input.membershipId, input.roleKey],
    )
  })
  return { success: true }
}

export async function attestCurrentUserMfa(context: AuthContext) {
  if (context.claims.aal !== 'aal2') {
    throw new Error('Complete two-factor sign-in before attesting authenticators')
  }
  const count = await listVerifiedTotpFactorCount(context.session.accessToken)
  if (count < 2) {
    throw new Error('Register and verify at least two TOTP authenticators')
  }

  await withRendoRuntime(context, null, async (transaction) => {
    await transaction.unsafe(
      'SELECT app_private.record_mfa_factor_attestation($1::smallint)',
      [count],
    )
  })
  return { verifiedTotpFactors: count }
}
