import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from 'node:crypto'

export interface StoredAuthSession {
  accessToken: string
  refreshToken: string
  expiresAt: number
  tokenType: 'bearer'
  purpose?: 'password_recovery'
}

const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7
const RECOVERY_SESSION_MAX_AGE_SECONDS = 15 * 60

function cookieName() {
  return process.env.NODE_ENV === 'production'
    ? '__Host-rendo_session'
    : 'rendo_session'
}

function encryptionKey() {
  const secret = process.env.SESSION_COOKIE_SECRET
  if (!secret || secret.length < 32) {
    throw new Error('SESSION_COOKIE_SECRET must be configured with at least 32 characters')
  }
  return createHash('sha256').update(secret, 'utf8').digest()
}

export function sealAuthSession(session: StoredAuthSession) {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', encryptionKey(), iv)
  const plaintext = Buffer.from(JSON.stringify(session), 'utf8')
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()])
  return Buffer.concat([iv, cipher.getAuthTag(), ciphertext]).toString('base64url')
}

export function unsealAuthSession(value: string): StoredAuthSession | null {
  try {
    if (value.length > 8192) return null
    const payload = Buffer.from(value, 'base64url')
    if (payload.length < 29) return null

    const iv = payload.subarray(0, 12)
    const tag = payload.subarray(12, 28)
    const ciphertext = payload.subarray(28)
    const decipher = createDecipheriv('aes-256-gcm', encryptionKey(), iv)
    decipher.setAuthTag(tag)
    const plaintext = Buffer.concat([
      decipher.update(ciphertext),
      decipher.final(),
    ])
    const parsed: unknown = JSON.parse(plaintext.toString('utf8'))
    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      !('accessToken' in parsed) ||
      !('refreshToken' in parsed) ||
      !('expiresAt' in parsed) ||
      typeof parsed.accessToken !== 'string' ||
      typeof parsed.refreshToken !== 'string' ||
      typeof parsed.expiresAt !== 'number' ||
      parsed.accessToken.length < 20 ||
      parsed.refreshToken.length < 8
    ) {
      return null
    }

    return {
      accessToken: parsed.accessToken,
      refreshToken: parsed.refreshToken,
      expiresAt: parsed.expiresAt,
      tokenType: 'bearer',
      ...('purpose' in parsed && parsed.purpose === 'password_recovery' ? { purpose: 'password_recovery' as const } : {}),
    }
  } catch {
    return null
  }
}

export function readAuthSession(request: Request): StoredAuthSession | null {
  const cookieHeader = request.headers.get('cookie')
  if (!cookieHeader) return null

  const name = cookieName()
  for (const part of cookieHeader.split(';')) {
    const separator = part.indexOf('=')
    if (separator < 0) continue
    if (part.slice(0, separator).trim() !== name) continue
    return unsealAuthSession(part.slice(separator + 1).trim())
  }
  return null
}

export function authSessionCookie(
  session: StoredAuthSession,
  request: Request,
): string {
  const secure =
    process.env.NODE_ENV === 'production' ||
    new URL(request.url).protocol === 'https:'
  const parts = [
    `${cookieName()}=${sealAuthSession(session)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${session.purpose === 'password_recovery' ? RECOVERY_SESSION_MAX_AGE_SECONDS : SESSION_MAX_AGE_SECONDS}`,
  ]
  if (secure) parts.push('Secure')
  return parts.join('; ')
}

export function clearAuthSessionCookie(request: Request): string {
  const secure =
    process.env.NODE_ENV === 'production' ||
    new URL(request.url).protocol === 'https:'
  const parts = [
    `${cookieName()}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
    'Expires=Thu, 01 Jan 1970 00:00:00 GMT',
  ]
  if (secure) parts.push('Secure')
  return parts.join('; ')
}

export function isSameOriginRequest(request: Request): boolean {
  const origin = request.headers.get('origin')
  if (!origin) return false

  try {
    if (new URL(origin).origin !== new URL(request.url).origin) return false
    const fetchSite = request.headers.get('sec-fetch-site')
    return !fetchSite || fetchSite === 'same-origin' || fetchSite === 'none'
  } catch {
    return false
  }
}
