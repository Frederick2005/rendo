import { createFileRoute } from '@tanstack/react-router'
import { loadAuthContext } from '../../server/auth/auth-context.server'
import { isSameOriginRequest } from '../../server/auth/session.server'
import {
  acceptSchoolInvitation,
  approveSchoolCreation,
  attestCurrentUserMfa,
  changeMemberRole,
  createSchoolInvitation,
  requestSchoolCreation,
} from '../../server/operations.server'

function json(
  data: unknown,
  status = 200,
  extraHeaders?: HeadersInit,
) {
  const headers = new Headers(extraHeaders)
  headers.set('Cache-Control', 'no-store')
  headers.set('Vary', 'Cookie')
  return Response.json(data, { status, headers })
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isUuid(value: unknown): value is string {
  return typeof value === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)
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

export const Route = createFileRoute('/api/commands')({
  server: {
    handlers: {
      POST: async ({ request }) => {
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
        const refreshHeaders = loaded.cookieHeader
          ? { 'Set-Cookie': loaded.cookieHeader }
          : undefined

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
      },
    },
  },
})
