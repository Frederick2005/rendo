import { createHash, randomBytes } from 'node:crypto'
import type { AuthContext } from './auth/auth-context.server'
import { withRendoRuntime } from './db.server'
import { listVerifiedTotpFactorCount } from './auth/supabase-auth.server'

function firstString(rows: Record<string, unknown>[], field: string): string {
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

export async function approveSchoolCreation(context: AuthContext, requestId: string) {
  const factorCount = await listVerifiedTotpFactorCount(context.session.accessToken)
  if (context.claims.aal !== 'aal2' || factorCount < 2) {
    throw new Error('Platform approval requires AAL2 and two verified TOTP authenticators')
  }

  return withRendoRuntime(context, null, async (transaction) => {
    await transaction.unsafe('SELECT app_private.record_mfa_factor_attestation($1::smallint)', [
      factorCount,
    ])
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

  const result = await withRendoRuntime(context, input.schoolId, async (transaction) => {
    if (factorCount >= 2) {
      await transaction.unsafe('SELECT app_private.record_mfa_factor_attestation($1::smallint)', [
        factorCount,
      ])
    }
    const rows = await transaction.unsafe(
      'SELECT app_private.create_school_invitation($1::uuid, $2, $3, $4, $5, $6::timestamptz) AS invitation_id',
      [input.schoolId, input.contactType, input.contactValue, input.roleKey, tokenHash, expiresAt],
    )
    return { invitationId: firstString(rows, 'invitation_id') }
  })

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
      await transaction.unsafe('SELECT app_private.record_mfa_factor_attestation($1::smallint)', [
        factorCount,
      ])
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
      await transaction.unsafe('SELECT app_private.record_mfa_factor_attestation($1::smallint)', [
        factorCount,
      ])
    }
    await transaction.unsafe('SELECT app_private.change_member_role($1::uuid, $2::uuid, $3)', [
      input.schoolId,
      input.membershipId,
      input.roleKey,
    ])
  })
  return { success: true }
}

async function withAttestedRuntime<T>(
  context: AuthContext,
  requestedSchoolId: string | null,
  operation: (transaction: Parameters<Parameters<typeof withRendoRuntime>[2]>[0]) => Promise<T>,
): Promise<T> {
  if (context.claims.aal !== 'aal2') {
    throw new Error('Complete two-factor sign-in before this operation')
  }
  const factorCount = await listVerifiedTotpFactorCount(context.session.accessToken)
  if (factorCount < 2) {
    throw new Error('Register and verify at least two TOTP authenticators')
  }
  return withRendoRuntime(context, requestedSchoolId, async (transaction) => {
    await transaction.unsafe('SELECT app_private.record_mfa_factor_attestation($1::smallint)', [
      factorCount,
    ])
    return operation(transaction)
  })
}

export async function setSchoolModule(
  context: AuthContext,
  input: { schoolId: string; moduleKey: string; enabled: boolean },
) {
  await withAttestedRuntime(context, input.schoolId, async (transaction) => {
    await transaction.unsafe('SELECT app_private.set_school_module($1::uuid, $2, $3)', [
      input.schoolId,
      input.moduleKey,
      input.enabled,
    ])
  })
  return { success: true }
}

export async function requestSchoolExport(
  context: AuthContext,
  input: { schoolId: string; reason: string },
) {
  return withAttestedRuntime(context, input.schoolId, async (transaction) => {
    const rows = await transaction.unsafe(
      'SELECT app_private.request_school_export($1::uuid, $2) AS request_id',
      [input.schoolId, input.reason],
    )
    return { requestId: firstString(rows, 'request_id') }
  })
}

export async function approveSchoolExport(context: AuthContext, requestId: string) {
  return withAttestedRuntime(context, null, async (transaction) => {
    await transaction.unsafe('SELECT app_private.approve_school_export($1::uuid)', [requestId])
    return { requestId }
  })
}

export async function denySchoolExport(context: AuthContext, requestId: string, reason: string) {
  return withAttestedRuntime(context, null, async (transaction) => {
    await transaction.unsafe('SELECT app_private.deny_school_export($1::uuid, $2)', [
      requestId,
      reason,
    ])
    return { requestId }
  })
}

export async function recordSchoolExportArtifact(
  context: AuthContext,
  input: {
    requestId: string
    storagePath: string
    checksumSha256: string
    fileSizeBytes: number
    format: 'zip' | 'jsonl' | 'csv'
    expiresAt: string
  },
) {
  return withAttestedRuntime(context, null, async (transaction) => {
    const rows = await transaction.unsafe(
      'SELECT app_private.record_school_export_artifact($1::uuid, $2, $3, $4::bigint, $5, $6::timestamptz) AS artifact_id',
      [
        input.requestId,
        input.storagePath,
        input.checksumSha256,
        input.fileSizeBytes,
        input.format,
        input.expiresAt,
      ],
    )
    return { artifactId: firstString(rows, 'artifact_id') }
  })
}

export async function releaseSchoolExport(context: AuthContext, requestId: string) {
  return withAttestedRuntime(context, null, async (transaction) => {
    const rows = await transaction.unsafe(
      'SELECT app_private.release_school_export($1::uuid) AS artifact_id',
      [requestId],
    )
    return { artifactId: firstString(rows, 'artifact_id') }
  })
}

export async function requestSupportAccess(
  context: AuthContext,
  input: { schoolId: string; reason: string; scope: string[]; durationMinutes: number },
) {
  return withAttestedRuntime(context, null, async (transaction) => {
    const rows = await transaction.unsafe(
      'SELECT app_private.request_support_access($1::uuid, $2, $3::text[], $4::smallint) AS request_id',
      [input.schoolId, input.reason, input.scope, input.durationMinutes],
    )
    return { requestId: firstString(rows, 'request_id') }
  })
}

export async function approveSupportAccess(
  context: AuthContext,
  input: { schoolId: string; requestId: string },
) {
  return withAttestedRuntime(context, input.schoolId, async (transaction) => {
    const rows = await transaction.unsafe(
      'SELECT app_private.approve_support_access($1::uuid) AS grant_id',
      [input.requestId],
    )
    return { grantId: firstString(rows, 'grant_id') }
  })
}

export async function revokeSupportAccess(
  context: AuthContext,
  input: { schoolId: string; grantId: string; reason: string },
) {
  await withAttestedRuntime(context, input.schoolId, async (transaction) => {
    await transaction.unsafe('SELECT app_private.revoke_support_access($1::uuid, $2)', [
      input.grantId,
      input.reason,
    ])
  })
  return { success: true }
}

export async function supportReadSchoolSummary(context: AuthContext, schoolId: string) {
  return withAttestedRuntime(context, null, async (transaction) => {
    const rows = await transaction.unsafe(
      'SELECT * FROM app_private.support_read_school_summary($1::uuid)',
      [schoolId],
    )
    return rows[0] ?? null
  })
}

export async function supportReadStudents(
  context: AuthContext,
  input: { schoolId: string; search?: string; limit?: number; offset?: number },
) {
  return withAttestedRuntime(context, null, async (transaction) => {
    const rows = await transaction.unsafe(
      'SELECT * FROM app_private.support_read_students($1::uuid, $2, $3::integer, $4::integer)',
      [input.schoolId, input.search ?? null, input.limit ?? 50, input.offset ?? 0],
    )
    return rows
  })
}

export async function requestPlatformOwnerBootstrap(
  context: AuthContext,
  input: { targetAuthUserId: string; reason: string },
) {
  return withAttestedRuntime(context, null, async (transaction) => {
    const rows = await transaction.unsafe(
      'SELECT app_private.request_platform_owner_bootstrap($1::uuid, $2) AS request_id',
      [input.targetAuthUserId, input.reason],
    )
    return { requestId: firstString(rows, 'request_id') }
  })
}

export async function approvePlatformOwnerBootstrap(context: AuthContext, requestId: string) {
  return withAttestedRuntime(context, null, async (transaction) => {
    const rows = await transaction.unsafe(
      'SELECT app_private.approve_platform_owner_bootstrap($1::uuid) AS target_auth_user_id',
      [requestId],
    )
    return { targetAuthUserId: firstString(rows, 'target_auth_user_id') }
  })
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
    await transaction.unsafe('SELECT app_private.record_mfa_factor_attestation($1::smallint)', [
      count,
    ])
  })
  return { verifiedTotpFactors: count }
}
