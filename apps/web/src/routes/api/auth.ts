import { createFileRoute } from '@tanstack/react-router'
import {
  loadAuthContext,
  sessionSummary,
} from '../../server/auth/auth-context.server'
import {
  authSessionCookie,
  clearAuthSessionCookie,
  isSameOriginRequest,
} from '../../server/auth/session.server'
import {
  challengeTotpFactor,
  enrollTotpFactor,
  listTotpFactors,
  refreshAuthSession,
  requestPasswordReset,
  signInWithPassword,
  signOutAuthSession,
  signUpWithPassword,
  unenrollTotpFactor,
  updatePassword,
  verifyAccessToken,
  verifyAuthOtp,
  verifyTotpFactor,
} from '../../server/auth/supabase-auth.server'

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

export const Route = createFileRoute('/api/auth')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          const loaded = await loadAuthContext(request)
          const headers = new Headers()
          if (loaded.cookieHeader) headers.set('Set-Cookie', loaded.cookieHeader)
          return json(
            loaded.context
              ? { authenticated: true, user: sessionSummary(loaded.context) }
              : { authenticated: false },
            200,
            headers,
          )
        } catch {
          return json({ error: 'Authentication service is temporarily unavailable' }, 503)
        }
      },
      POST: async ({ request }) => {
        if (!isSameOriginRequest(request)) {
          return json({ error: 'Request origin was not accepted' }, 403)
        }

        try {
          const body = await readBody(request)
          const action = body.action

          if (action === 'sign-in') {
            const verified = await signInWithPassword(body.identifier, body.password)
            return json(
              { authenticated: true, user: sessionSummary(verified) },
              200,
              { 'Set-Cookie': authSessionCookie(verified.session, request) },
            )
          }

          if (action === 'sign-up') {
            await signUpWithPassword(
              body.identifier,
              body.password,
              typeof body.captchaToken === 'string' ? body.captchaToken : undefined,
            )
            return json(
              { accepted: true, message: 'If registration is permitted, a verification message has been sent.' },
              202,
            )
          }

          if (action === 'verify-signup') {
            const verified = await verifyAuthOtp(body.identifier, body.token, 'signup')
            return json(
              { authenticated: true, user: sessionSummary(verified) },
              200,
              { 'Set-Cookie': authSessionCookie(verified.session, request) },
            )
          }

          if (action === 'request-password-reset') {
            await requestPasswordReset(
              body.identifier,
              typeof body.captchaToken === 'string' ? body.captchaToken : undefined,
            )
            return json(
              { accepted: true, message: 'If the account exists, password recovery instructions have been sent.' },
              202,
            )
          }

          if (action === 'verify-password-reset') {
            const verified = await verifyAuthOtp(body.identifier, body.token, 'recovery')
            return json(
              { authenticated: true, recovery: true, user: sessionSummary(verified) },
              200,
              { 'Set-Cookie': authSessionCookie(verified.session, request) },
            )
          }

          if (action === 'sign-out') {
            const loaded = await loadAuthContext(request)
            if (loaded.context) {
              await signOutAuthSession(loaded.context.session.accessToken)
            }
            return json(
              { success: true },
              200,
              { 'Set-Cookie': clearAuthSessionCookie(request) },
            )
          }

          const loaded = await loadAuthContext(request)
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

          if (action === 'update-password') {
            await updatePassword(
              context.session.accessToken,
              body.newPassword,
            )
            return json({ success: true }, 200, refreshHeaders)
          }

          if (action === 'mfa-enroll') {
            const friendlyName =
              typeof body.friendlyName === 'string' ? body.friendlyName : 'Rendo authenticator'
            const factor = await enrollTotpFactor(context.session.accessToken, friendlyName)
            return json({ factor }, 200, refreshHeaders)
          }

          if (action === 'mfa-challenge') {
            if (!isUuid(body.factorId)) throw new Error('Invalid authenticator identifier')
            const challenge = await challengeTotpFactor(context.session.accessToken, body.factorId)
            return json({ challenge }, 200, refreshHeaders)
          }

          if (action === 'mfa-verify') {
            if (
              !isUuid(body.factorId) ||
              typeof body.challengeId !== 'string' ||
              typeof body.code !== 'string' ||
              !/^\d{6,8}$/.test(body.code)
            ) {
              throw new Error('Invalid authenticator verification details')
            }
            const session = await verifyTotpFactor(
              context.session.accessToken,
              body.factorId,
              body.challengeId,
              body.code,
            )
            const verified = await verifyAccessToken(session)
            if (!verified) throw new Error('The verified session could not be confirmed')
            return json(
              { authenticated: true, user: sessionSummary(verified) },
              200,
              { 'Set-Cookie': authSessionCookie(session, request) },
            )
          }

          if (action === 'mfa-unenroll') {
            if (!isUuid(body.factorId)) throw new Error('Invalid authenticator identifier')
            await unenrollTotpFactor(context.session.accessToken, body.factorId)
            const refreshed = await refreshAuthSession(context.session.refreshToken)
            if (refreshed) {
              const verified = await verifyAccessToken(refreshed)
              if (verified) {
                return json(
                  { success: true, user: sessionSummary(verified) },
                  200,
                  { 'Set-Cookie': authSessionCookie(refreshed, request) },
                )
              }
            }
            return json(
              { success: true },
              200,
              { 'Set-Cookie': clearAuthSessionCookie(request) },
            )
          }

          if (action === 'mfa-factors') {
            const factors = await listTotpFactors(context.session.accessToken)
            return json({ factors }, 200, refreshHeaders)
          }

          return json({ error: 'Unknown authentication action' }, 400, refreshHeaders)
        } catch (error) {
          const message =
            error instanceof Error
              ? error.message
              : 'Authentication request failed'
          const status = message.includes('temporarily unavailable') ? 503 : 400
          return json({ error: message }, status)
        }
      },
    },
  },
})
