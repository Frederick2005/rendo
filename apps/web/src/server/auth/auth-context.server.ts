import {
  authSessionCookie,
  clearAuthSessionCookie,
  readAuthSession,
  type StoredAuthSession,
} from './session.server'
import {
  refreshAuthSession,
  verifyAccessToken,
  type VerifiedAuthSession,
} from './supabase-auth.server'

export type AuthContext = VerifiedAuthSession

export interface LoadedAuthContext {
  context: AuthContext | null
  cookieHeader?: string
}

export class UnauthorizedError extends Error {
  constructor() {
    super('Authentication is required')
    this.name = 'UnauthorizedError'
  }
}

const refreshInFlight = new Map<string, Promise<StoredAuthSession | null>>()

async function refreshOnce(refreshToken: string): Promise<StoredAuthSession | null> {
  const existing = refreshInFlight.get(refreshToken)
  if (existing) return existing

  const pending = refreshAuthSession(refreshToken)
  refreshInFlight.set(refreshToken, pending)
  try {
    return await pending
  } finally {
    refreshInFlight.delete(refreshToken)
  }
}

export async function loadAuthContext(request: Request): Promise<LoadedAuthContext> {
  const storedSession = readAuthSession(request)
  if (!storedSession) return { context: null }

  let session = storedSession
  let cookieHeader: string | undefined

  if (session.expiresAt <= Math.floor(Date.now() / 1000) + 60) {
    const refreshed = await refreshOnce(session.refreshToken)
    if (!refreshed) {
      return {
        context: null,
        cookieHeader: clearAuthSessionCookie(request),
      }
    }
    session =
      storedSession.purpose === 'password_recovery'
        ? { ...refreshed, purpose: 'password_recovery' }
        : refreshed
    cookieHeader = authSessionCookie(session, request)
  }

  const verified = await verifyAccessToken(session)
  if (!verified) {
    return {
      context: null,
      cookieHeader: clearAuthSessionCookie(request),
    }
  }

  return { context: verified, ...(cookieHeader ? { cookieHeader } : {}) }
}

export async function requireAuthContext(request: Request): Promise<AuthContext> {
  const loaded = await loadAuthContext(request)
  if (!loaded.context) throw new UnauthorizedError()
  return loaded.context
}

export function sessionSummary(context: AuthContext) {
  return {
    id: context.user.id,
    email: context.user.email,
    phone: context.user.phone,
    emailVerified: context.user.emailConfirmedAt !== null,
    phoneVerified: context.user.phoneConfirmedAt !== null,
    aal: context.claims.aal,
  }
}
