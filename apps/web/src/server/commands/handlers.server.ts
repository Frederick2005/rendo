import { loadAuthContext } from '../auth/auth-context.server'
import { isSameOriginRequest } from '../auth/session.server'
import {
  acceptSchoolInvitation,
  approveSchoolCreation,
  attestCurrentUserMfa,
  changeMemberRole,
  createSchoolInvitation,
  requestSchoolCreation,
  setSchoolModule,
  createSubscriptionCheckout,
  getSchoolSubscription,
  listSubscriptionInvoices,
  getSchoolModules,
  issueSubscriptionInvoice,
  listSupportAccessRequests,
  listSchoolExportRequests,
  listPendingSchoolExports,
  listPendingSupportAccessRequests,
  requestSchoolExport,
  approveSchoolExport,
  denySchoolExport,
  recordSchoolExportArtifact,
  releaseSchoolExport,
  requestSupportAccess,
  approveSupportAccess,
  revokeSupportAccess,
  supportReadSchoolSummary,
  supportReadStudents,
  requestPlatformOwnerBootstrap,
  approvePlatformOwnerBootstrap,
} from '../operations.server'

function json(data: unknown, status = 200, extraHeaders?: HeadersInit) {
  const headers = new Headers(extraHeaders)
  headers.set('Cache-Control', 'no-store')
  headers.set('Vary', 'Cookie')
  return Response.json(data, { status, headers })
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isUuid(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)
  )
}

async function readBody(request: Request): Promise<Record<string, unknown>> {
  const length = Number(request.headers.get('content-length') ?? '0')
  if (length > 8192) throw new Error('Request body is too large')
  const value: unknown = await request.json()
  if (!isRecord(value)) throw new Error('Invalid request body')
  return value
}

function errorStatus(error: unknown) {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = (error as { code?: unknown }).code
    if (code === '42501') return 403
    if (code === '23505') return 409
  }
  const message = error instanceof Error ? error.message : ''
  if (message.includes('temporarily unavailable')) return 503
  if (message.includes('Authentication is required')) return 401
  return 400
}

export async function handleCommandRequest(request: Request) {
  if (!isSameOriginRequest(request)) {
    return json({ error: 'Request origin was not accepted' }, 403)
  }

  let loaded: Awaited<ReturnType<typeof loadAuthContext>>
  try {
    loaded = await loadAuthContext(request)
  } catch {
    return json({ error: 'Authentication service is temporarily unavailable' }, 503)
  }
  if (!loaded.context) {
    return json(
      { error: 'Authentication is required' },
      401,
      loaded.cookieHeader ? { 'Set-Cookie': loaded.cookieHeader } : undefined,
    )
  }

  const context = loaded.context
  const refreshHeaders = loaded.cookieHeader ? { 'Set-Cookie': loaded.cookieHeader } : undefined

  if (context.session.purpose === 'password_recovery') {
    return json(
      { error: 'Complete password recovery before using school operations' },
      403,
      refreshHeaders,
    )
  }

  try {
    const body = await readBody(request)
    switch (body.action) {
      case 'request-school-creation': {
        if (typeof body.slug !== 'string' || typeof body.name !== 'string') {
          throw new Error('School name and slug are required')
        }
        const result = await requestSchoolCreation(context, {
          slug: body.slug,
          name: body.name,
          district: typeof body.district === 'string' ? body.district : null,
        })
        return json(result, 201, refreshHeaders)
      }

      case 'approve-school-creation': {
        if (!isUuid(body.requestId)) throw new Error('Invalid school request identifier')
        const result = await approveSchoolCreation(context, body.requestId)
        return json(result, 200, refreshHeaders)
      }

      case 'create-school-invitation': {
        if (
          !isUuid(body.schoolId) ||
          (body.contactType !== 'email' && body.contactType !== 'phone') ||
          typeof body.contactValue !== 'string' ||
          typeof body.roleKey !== 'string'
        ) {
          throw new Error('Invalid invitation details')
        }
        const result = await createSchoolInvitation(context, {
          schoolId: body.schoolId,
          contactType: body.contactType,
          contactValue: body.contactValue,
          roleKey: body.roleKey,
        })
        return json(result, 201, refreshHeaders)
      }

      case 'accept-school-invitation': {
        if (
          !isUuid(body.invitationId) ||
          typeof body.token !== 'string' ||
          body.token.length < 32 ||
          body.token.length > 256
        ) {
          throw new Error('Invalid invitation details')
        }
        const result = await acceptSchoolInvitation(context, {
          invitationId: body.invitationId,
          token: body.token,
        })
        return json(result, 200, refreshHeaders)
      }

      case 'change-member-role': {
        if (
          !isUuid(body.schoolId) ||
          !isUuid(body.membershipId) ||
          typeof body.roleKey !== 'string'
        ) {
          throw new Error('Invalid role-change details')
        }
        const result = await changeMemberRole(context, {
          schoolId: body.schoolId,
          membershipId: body.membershipId,
          roleKey: body.roleKey,
        })
        return json(result, 200, refreshHeaders)
      }

      case 'get-school-subscription': {
        if (!isUuid(body.schoolId)) throw new Error('Invalid school identifier')
        const result = await getSchoolSubscription(context, body.schoolId)
        return json(result, 200, refreshHeaders)
      }

      case 'list-subscription-invoices': {
        if (!isUuid(body.schoolId)) throw new Error('Invalid school identifier')
        const result = await listSubscriptionInvoices(context, body.schoolId)
        return json(result, 200, refreshHeaders)
      }

      case 'get-school-modules': {
        if (!isUuid(body.schoolId)) throw new Error('Invalid school identifier')
        const result = await getSchoolModules(context, body.schoolId)
        return json(result, 200, refreshHeaders)
      }

      case 'issue-subscription-invoice': {
        if (!isUuid(body.schoolId)) throw new Error('Invalid school identifier')
        const result = await issueSubscriptionInvoice(context, body.schoolId)
        return json(result, 201, refreshHeaders)
      }

      case 'list-support-access-requests': {
        if (!isUuid(body.schoolId)) throw new Error('Invalid school identifier')
        const result = await listSupportAccessRequests(context, body.schoolId)
        return json(result, 200, refreshHeaders)
      }

      case 'list-school-export-requests': {
        if (!isUuid(body.schoolId)) throw new Error('Invalid school identifier')
        const result = await listSchoolExportRequests(context, body.schoolId)
        return json(result, 200, refreshHeaders)
      }

      case 'list-pending-school-exports': {
        const result = await listPendingSchoolExports(context)
        return json(result, 200, refreshHeaders)
      }

      case 'list-pending-support-access-requests': {
        const result = await listPendingSupportAccessRequests(context)
        return json(result, 200, refreshHeaders)
      }

      case 'create-subscription-checkout': {
        if (
          !isUuid(body.schoolId) ||
          !isUuid(body.invoiceId) ||
          typeof body.idempotencyKey !== 'string' ||
          typeof body.customerName !== 'string' ||
          typeof body.customerEmail !== 'string' ||
          typeof body.customerPhone !== 'string'
        ) {
          throw new Error('Invalid subscription checkout details')
        }
        const appOrigin = process.env.APP_BASE_URL
        if (!appOrigin) throw new Error('APP_BASE_URL must be configured on the server')
        const result = await createSubscriptionCheckout(context, {
          schoolId: body.schoolId,
          invoiceId: body.invoiceId,
          idempotencyKey: body.idempotencyKey,
          customerName: body.customerName,
          customerEmail: body.customerEmail,
          customerPhone: body.customerPhone,
          appOrigin,
        })
        return json(result, 200, refreshHeaders)
      }

      case 'set-school-module': {
        if (
          !isUuid(body.schoolId) ||
          typeof body.moduleKey !== 'string' ||
          body.moduleKey.length > 100 ||
          typeof body.enabled !== 'boolean'
        ) {
          throw new Error('Invalid module update details')
        }
        const result = await setSchoolModule(context, {
          schoolId: body.schoolId,
          moduleKey: body.moduleKey,
          enabled: body.enabled,
        })
        return json(result, 200, refreshHeaders)
      }

      case 'request-school-export': {
        if (!isUuid(body.schoolId) || typeof body.reason !== 'string') {
          throw new Error('Invalid export request details')
        }
        const result = await requestSchoolExport(context, {
          schoolId: body.schoolId,
          reason: body.reason,
        })
        return json(result, 201, refreshHeaders)
      }

      case 'approve-school-export': {
        if (!isUuid(body.requestId)) throw new Error('Invalid export request identifier')
        const result = await approveSchoolExport(context, body.requestId)
        return json(result, 200, refreshHeaders)
      }

      case 'deny-school-export': {
        if (!isUuid(body.requestId) || typeof body.reason !== 'string') {
          throw new Error('Invalid export denial details')
        }
        const result = await denySchoolExport(context, body.requestId, body.reason)
        return json(result, 200, refreshHeaders)
      }

      case 'record-school-export-artifact': {
        if (
          !isUuid(body.requestId) ||
          typeof body.storagePath !== 'string' ||
          typeof body.checksumSha256 !== 'string' ||
          !/^[0-9a-f]{64}$/.test(body.checksumSha256) ||
          typeof body.fileSizeBytes !== 'number' ||
          !Number.isSafeInteger(body.fileSizeBytes) ||
          body.fileSizeBytes <= 0 ||
          (body.format !== 'zip' && body.format !== 'jsonl' && body.format !== 'csv') ||
          typeof body.expiresAt !== 'string' ||
          !Number.isFinite(Date.parse(body.expiresAt))
        ) {
          throw new Error('Invalid export artifact details')
        }
        const result = await recordSchoolExportArtifact(context, {
          requestId: body.requestId,
          storagePath: body.storagePath,
          checksumSha256: body.checksumSha256,
          fileSizeBytes: body.fileSizeBytes,
          format: body.format,
          expiresAt: body.expiresAt,
        })
        return json(result, 201, refreshHeaders)
      }

      case 'release-school-export': {
        if (!isUuid(body.requestId)) throw new Error('Invalid export request identifier')
        const result = await releaseSchoolExport(context, body.requestId)
        return json(result, 200, refreshHeaders)
      }

      case 'request-support-access': {
        if (
          !isUuid(body.schoolId) ||
          typeof body.reason !== 'string' ||
          !Array.isArray(body.scope) ||
          !body.scope.every((scope) => scope === 'school.read' || scope === 'students.read') ||
          body.scope.length < 1 ||
          body.scope.length > 2 ||
          typeof body.durationMinutes !== 'number' ||
          !Number.isInteger(body.durationMinutes) ||
          body.durationMinutes < 15 ||
          body.durationMinutes > 240
        ) {
          throw new Error('Invalid support access request details')
        }
        const result = await requestSupportAccess(context, {
          schoolId: body.schoolId,
          reason: body.reason,
          scope: body.scope,
          durationMinutes: body.durationMinutes,
        })
        return json(result, 201, refreshHeaders)
      }

      case 'approve-support-access': {
        if (!isUuid(body.schoolId) || !isUuid(body.requestId)) {
          throw new Error('Invalid support access approval details')
        }
        const result = await approveSupportAccess(context, {
          schoolId: body.schoolId,
          requestId: body.requestId,
        })
        return json(result, 200, refreshHeaders)
      }

      case 'revoke-support-access': {
        if (
          !isUuid(body.schoolId) ||
          !isUuid(body.grantId) ||
          typeof body.reason !== 'string'
        ) {
          throw new Error('Invalid support access revocation details')
        }
        const result = await revokeSupportAccess(context, {
          schoolId: body.schoolId,
          grantId: body.grantId,
          reason: body.reason,
        })
        return json(result, 200, refreshHeaders)
      }

      case 'support-read-school-summary': {
        if (!isUuid(body.schoolId)) throw new Error('Invalid school identifier')
        const result = await supportReadSchoolSummary(context, body.schoolId)
        return json(result, 200, refreshHeaders)
      }

      case 'support-read-students': {
        if (
          !isUuid(body.schoolId) ||
          (body.search !== undefined && typeof body.search !== 'string') ||
          (body.limit !== undefined &&
            (typeof body.limit !== 'number' || !Number.isInteger(body.limit))) ||
          (body.offset !== undefined &&
            (typeof body.offset !== 'number' || !Number.isInteger(body.offset)))
        ) {
          throw new Error('Invalid support learner query')
        }
        const result = await supportReadStudents(context, {
          schoolId: body.schoolId,
          search: typeof body.search === 'string' ? body.search : undefined,
          limit: typeof body.limit === 'number' ? body.limit : undefined,
          offset: typeof body.offset === 'number' ? body.offset : undefined,
        })
        return json(result, 200, refreshHeaders)
      }

      case 'request-platform-owner-bootstrap': {
        if (!isUuid(body.targetAuthUserId) || typeof body.reason !== 'string') {
          throw new Error('Invalid platform-owner bootstrap request')
        }
        const result = await requestPlatformOwnerBootstrap(context, {
          targetAuthUserId: body.targetAuthUserId,
          reason: body.reason,
        })
        return json(result, 201, refreshHeaders)
      }

      case 'approve-platform-owner-bootstrap': {
        if (!isUuid(body.requestId)) throw new Error('Invalid platform-owner request identifier')
        const result = await approvePlatformOwnerBootstrap(context, body.requestId)
        return json(result, 200, refreshHeaders)
      }

      case 'attest-mfa': {
        const result = await attestCurrentUserMfa(context)
        return json(result, 200, refreshHeaders)
      }

      default:
        return json({ error: 'Unknown server command' }, 400, refreshHeaders)
    }
  } catch (error) {
    const status = errorStatus(error)
    const message =
      status === 403
        ? 'You do not have permission to perform this operation'
        : status === 409
          ? 'The requested record already exists'
          : status === 503
            ? 'The service is temporarily unavailable'
            : status === 401
              ? 'Authentication is required'
              : error instanceof Error
                ? error.message
                : 'The operation could not be completed'
    return json({ error: message }, status, refreshHeaders)
  }
}
