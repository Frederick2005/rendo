import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  authSessionCookie,
  isSameOriginRequest,
  sealAuthSession,
  unsealAuthSession,
} from '../apps/web/src/server/auth/session.server'
import { normalizeSignInIdentifier } from '../apps/web/src/server/auth/supabase-auth.server'
import { safeServerError } from '../apps/web/src/server/errors.server'
import { isDemoAccessEnabled } from '../apps/web/src/server/demo-access.server'

const session = {
  accessToken: 'access-token-that-must-not-be-readable',
  refreshToken: 'refresh-token-that-must-not-be-readable',
  expiresAt: 1_900_000_000,
  tokenType: 'bearer' as const,
}

describe('server Auth session security', () => {
  beforeEach(() => {
    vi.stubEnv('SESSION_COOKIE_SECRET', 'rendo-test-only-cookie-secret-32-characters-minimum')
    vi.stubEnv('NODE_ENV', 'test')
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('encrypts and authenticates the session payload', () => {
    const sealed = sealAuthSession(session)
    expect(sealed).not.toContain(session.accessToken)
    expect(sealed).not.toContain(session.refreshToken)
    expect(unsealAuthSession(sealed)).toEqual(session)
  })

  it('rejects a tampered session cookie', () => {
    const sealed = sealAuthSession(session)
    const payload = Buffer.from(sealed, 'base64url')
    payload[20] = (payload[20] ?? 0) ^ 1
    expect(unsealAuthSession(payload.toString('base64url'))).toBeNull()
  })

  it('sets HttpOnly, SameSite and Secure cookie flags for HTTPS', () => {
    const cookie = authSessionCookie(session, new Request('https://rendo.example/api/auth'))
    expect(cookie).toContain('HttpOnly')
    expect(cookie).toContain('SameSite=Lax')
    expect(cookie).toContain('Secure')
    expect(cookie).toContain('Path=/')
  })

  it('preserves a short-lived password-recovery purpose', () => {
    const recoverySession = { ...session, purpose: 'password_recovery' as const }
    const sealed = sealAuthSession(recoverySession)
    expect(unsealAuthSession(sealed)).toEqual(recoverySession)
    const cookie = authSessionCookie(recoverySession, new Request('https://rendo.example/api/auth'))
    expect(cookie).toContain('Max-Age=900')
  })

  it('accepts only same-origin state-changing requests', () => {
    expect(
      isSameOriginRequest(
        new Request('https://rendo.example/api/auth', {
          method: 'POST',
          headers: { origin: 'https://rendo.example', 'sec-fetch-site': 'same-origin' },
        }),
      ),
    ).toBe(true)
    expect(
      isSameOriginRequest(
        new Request('https://rendo.example/api/auth', {
          method: 'POST',
          headers: { origin: 'https://attacker.example', 'sec-fetch-site': 'cross-site' },
        }),
      ),
    ).toBe(false)
    expect(
      isSameOriginRequest(
        new Request('https://rendo.example/api/auth', {
          method: 'POST',
        }),
      ),
    ).toBe(false)
  })
})

describe('Auth identifier validation', () => {
  it('normalizes email addresses', () => {
    expect(normalizeSignInIdentifier('  Staff@School.UG ')).toEqual({
      type: 'email',
      value: 'staff@school.ug',
    })
  })

  it('accepts E.164 phone numbers', () => {
    expect(normalizeSignInIdentifier('+256700123456')).toEqual({
      type: 'phone',
      value: '+256700123456',
    })
  })

  it('rejects local-format phone numbers and malformed identifiers', () => {
    expect(() => normalizeSignInIdentifier('0700123456')).toThrow()
    expect(() => normalizeSignInIdentifier('not-an-identifier')).toThrow()
  })
})

describe('safe server error responses', () => {
  it('logs diagnostic details without returning them to the client', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const secret = 'postgres connection string and private SQL detail'
    const result = safeServerError(new Error(secret), 'school command')

    expect(result).toEqual({
      status: 400,
      message: 'The request could not be completed. Check the supplied details.',
    })
    expect(JSON.stringify(result)).not.toContain(secret)
    expect(log).toHaveBeenCalledWith('[rendo] school command failed', expect.any(Error))
    log.mockRestore()
  })

  it('maps known permission, conflict and availability errors to safe messages', () => {
    expect(safeServerError({ code: '42501', message: 'private table name' }, 'command')).toEqual({
      status: 403,
      message: 'You do not have permission to perform this operation.',
    })
    expect(safeServerError({ code: '23505', message: 'private constraint' }, 'command')).toEqual({
      status: 409,
      message: 'The requested record already exists.',
    })
    expect(
      safeServerError(new Error('database temporarily unavailable: host xyz'), 'auth'),
    ).toEqual({
      status: 503,
      message: 'The service is temporarily unavailable. Please retry.',
    })
  })
})

describe('demo access feature gate', () => {
  it('is disabled unless the test environment explicitly enables it', () => {
    vi.stubEnv('RENDO_DEMO_ACCESS_ENABLED', '')
    expect(isDemoAccessEnabled()).toBe(false)

    vi.stubEnv('RENDO_DEMO_ACCESS_ENABLED', 'true')
    expect(isDemoAccessEnabled()).toBe(true)

    vi.stubEnv('RENDO_DEMO_ACCESS_ENABLED', 'false')
    expect(isDemoAccessEnabled()).toBe(false)

    vi.unstubAllEnvs()
  })
})
