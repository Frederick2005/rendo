import type { StoredAuthSession } from './session.server'

export interface VerifiedAuthUser {
  id: string
  email: string | null
  phone: string | null
  emailConfirmedAt: string | null
  phoneConfirmedAt: string | null
}

export interface VerifiedJwtClaims {
  sub: string
  role: 'authenticated'
  aal: 'aal1' | 'aal2'
}

export interface VerifiedAuthSession {
  session: StoredAuthSession
  user: VerifiedAuthUser
  claims: VerifiedJwtClaims
}

function config() {
  const url = process.env.SUPABASE_URL?.replace(/\/$/, '')
  const key = process.env.SUPABASE_PUBLISHABLE_KEY
  if (!url || !key) {
    throw new Error('SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY must be configured on the server')
  }
  return { url, key }
}

function authHeaders(accessToken?: string) {
  const { key } = config()
  return {
    apikey: key,
    'Content-Type': 'application/json',
    ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
  }
}

async function readResponse(response: Response): Promise<unknown> {
  const text = await response.text()
  if (!text) return null
  try {
    return JSON.parse(text) as unknown
  } catch {
    return null
  }
}

function asRecord(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null) {
    throw new Error('Supabase Auth returned an invalid response')
  }
  return value as Record<string, unknown>
}

function parseTokenResponse(value: unknown): StoredAuthSession {
  const body = asRecord(value)
  if (
    typeof body.access_token !== 'string' ||
    typeof body.refresh_token !== 'string' ||
    typeof body.expires_in !== 'number' ||
    (body.token_type !== undefined && body.token_type !== 'bearer')
  ) {
    throw new Error('Supabase Auth did not return a valid session')
  }
  const expiresAt =
    typeof body.expires_at === 'number'
      ? body.expires_at
      : Math.floor(Date.now() / 1000) + body.expires_in
  return {
    accessToken: body.access_token,
    refreshToken: body.refresh_token,
    expiresAt,
    tokenType: 'bearer',
  }
}

function parseClaims(accessToken: string, expectedUserId: string): VerifiedJwtClaims {
  const parts = accessToken.split('.')
  if (parts.length !== 3) throw new Error('Supabase returned an invalid access token')

  const encodedPayload = parts[1]
  if (!encodedPayload) throw new Error('Supabase returned an invalid access token')

  let payload: Record<string, unknown>
  try {
    payload = asRecord(
      JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8')) as unknown,
    )
  } catch {
    throw new Error('Supabase returned an invalid access token')
  }

  if (payload.sub !== expectedUserId || payload.role !== 'authenticated') {
    throw new Error('Supabase access token identity did not match the verified user')
  }

  return {
    sub: expectedUserId,
    role: 'authenticated',
    aal: payload.aal === 'aal2' ? 'aal2' : 'aal1',
  }
}

function parseUser(value: unknown): VerifiedAuthUser {
  const body = asRecord(value)
  if (typeof body.id !== 'string') {
    throw new Error('Supabase Auth did not return a user identity')
  }
  return {
    id: body.id,
    email: typeof body.email === 'string' ? body.email : null,
    phone: typeof body.phone === 'string' ? body.phone : null,
    emailConfirmedAt: typeof body.email_confirmed_at === 'string' ? body.email_confirmed_at : null,
    phoneConfirmedAt: typeof body.phone_confirmed_at === 'string' ? body.phone_confirmed_at : null,
  }
}

export function normalizeSignInIdentifier(
  value: unknown,
): { type: 'email'; value: string } | { type: 'phone'; value: string } {
  if (typeof value !== 'string') throw new Error('Enter a valid email address or phone number')
  const normalized = value.trim()
  if (normalized.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    return { type: 'email', value: normalized.toLowerCase() }
  }
  if (/^\+[1-9][0-9]{7,14}$/.test(normalized)) {
    return { type: 'phone', value: normalized }
  }
  throw new Error('Enter a valid email address or phone number')
}

function identifierPayload(identifier: ReturnType<typeof normalizeSignInIdentifier>) {
  return identifier.type === 'email' ? { email: identifier.value } : { phone: identifier.value }
}

function validatePassword(value: unknown, minimumLength: number) {
  if (typeof value !== 'string' || value.length < minimumLength || value.length > 128) {
    throw new Error(
      minimumLength > 1
        ? `Password must be between ${minimumLength} and 128 characters`
        : 'Enter your password',
    )
  }
  return value
}

export async function signInWithPassword(
  identifierValue: unknown,
  passwordValue: unknown,
): Promise<VerifiedAuthSession> {
  const identifier = normalizeSignInIdentifier(identifierValue)
  const password = validatePassword(passwordValue, 1)
  const { url } = config()

  let response: Response
  try {
    response = await fetch(`${url}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ ...identifierPayload(identifier), password }),
    })
  } catch {
    throw new Error('Sign-in service is temporarily unavailable')
  }

  if (response.status === 429) {
    throw new Error('Too many sign-in attempts. Wait before trying again.')
  }
  if (response.status >= 500) {
    throw new Error('Sign-in service is temporarily unavailable')
  }
  const data = await readResponse(response)
  if (!response.ok) {
    throw new Error('Email/phone or password was not accepted')
  }

  const session = parseTokenResponse(data)
  const user = await getAuthUser(session.accessToken)
  if (!user) throw new Error('The verified session could not be confirmed')
  return {
    session,
    user,
    claims: parseClaims(session.accessToken, user.id),
  }
}

export async function signUpWithPassword(
  identifierValue: unknown,
  passwordValue: unknown,
  captchaToken?: string,
): Promise<void> {
  const identifier = normalizeSignInIdentifier(identifierValue)
  const password = validatePassword(passwordValue, 12)
  const { url } = config()
  const body: Record<string, unknown> = {
    ...identifierPayload(identifier),
    password,
  }
  if (captchaToken) body.gotrue_meta_security = { captcha_token: captchaToken }

  let response: Response
  try {
    response = await fetch(`${url}/auth/v1/signup`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(body),
    })
  } catch {
    throw new Error('Registration service is temporarily unavailable')
  }

  if (response.status === 429) {
    throw new Error('Too many registration attempts. Wait before trying again.')
  }
  if (response.status >= 500) {
    throw new Error('Registration service is temporarily unavailable')
  }

  // Duplicate and new-account responses are intentionally indistinguishable.
  // The Auth trigger creates only a minimal profile, never a membership or role.
  await readResponse(response)
}

export async function verifyAuthOtp(
  identifierValue: unknown,
  tokenValue: unknown,
  type: 'signup' | 'sms' | 'recovery',
): Promise<VerifiedAuthSession> {
  const identifier = normalizeSignInIdentifier(identifierValue)
  const token = typeof tokenValue === 'string' ? tokenValue.trim() : ''
  if (!/^\d{6,8}$/.test(token)) {
    throw new Error('Enter the verification code from your message')
  }

  const { url } = config()
  const body = {
    ...identifierPayload(identifier),
    token,
    type: identifier.type === 'phone' && type === 'signup' ? 'sms' : type,
  }

  const response = await fetch(`${url}/auth/v1/verify`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(body),
  })
  const data = await readResponse(response)
  if (!response.ok) {
    throw new Error('The verification code is invalid or has expired')
  }

  const session = parseTokenResponse(data)
  const user = await getAuthUser(session.accessToken)
  if (!user) throw new Error('The verified session could not be confirmed')
  return {
    session,
    user,
    claims: parseClaims(session.accessToken, user.id),
  }
}

export async function requestPasswordReset(
  identifierValue: unknown,
  captchaToken?: string,
): Promise<void> {
  const identifier = normalizeSignInIdentifier(identifierValue)
  const { url } = config()
  const body: Record<string, unknown> = identifierPayload(identifier)
  if (captchaToken) body.gotrue_meta_security = { captcha_token: captchaToken }

  let response: Response
  try {
    response = await fetch(`${url}/auth/v1/recover`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(body),
    })
  } catch {
    throw new Error('Password recovery is temporarily unavailable')
  }

  if (response.status === 429) {
    throw new Error('Too many recovery attempts. Wait before trying again.')
  }
  if (response.status >= 500) {
    throw new Error('Password recovery is temporarily unavailable')
  }

  // Do not reveal whether an email address or phone number has an account.
  await readResponse(response)
}

export async function updatePassword(
  accessToken: string,
  newPasswordValue: unknown,
): Promise<void> {
  const password = validatePassword(newPasswordValue, 12)
  const { url } = config()
  const response = await fetch(`${url}/auth/v1/user`, {
    method: 'PUT',
    headers: authHeaders(accessToken),
    body: JSON.stringify({ password }),
  })
  await readResponse(response)
  if (!response.ok) throw new Error('Password could not be updated')
}

export async function refreshAuthSession(refreshToken: string): Promise<StoredAuthSession | null> {
  const { url } = config()
  const response = await fetch(`${url}/auth/v1/token?grant_type=refresh_token`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ refresh_token: refreshToken }),
  })
  const data = await readResponse(response)
  if (response.status >= 500) throw new Error('Supabase Auth refresh is temporarily unavailable')
  if (!response.ok) return null
  try {
    return parseTokenResponse(data)
  } catch {
    return null
  }
}

export async function getAuthUser(accessToken: string): Promise<VerifiedAuthUser | null> {
  const { url } = config()
  const response = await fetch(`${url}/auth/v1/user`, {
    method: 'GET',
    headers: authHeaders(accessToken),
  })
  const data = await readResponse(response)
  if (response.status >= 500) throw new Error('Supabase Auth is temporarily unavailable')
  if (!response.ok) return null
  try {
    return parseUser(data)
  } catch {
    return null
  }
}

export async function verifyAccessToken(
  session: StoredAuthSession,
): Promise<VerifiedAuthSession | null> {
  const user = await getAuthUser(session.accessToken)
  if (!user) return null
  try {
    return {
      session,
      user,
      claims: parseClaims(session.accessToken, user.id),
    }
  } catch {
    return null
  }
}

export async function signOutAuthSession(accessToken: string): Promise<void> {
  const { url } = config()
  await fetch(`${url}/auth/v1/logout`, {
    method: 'POST',
    headers: authHeaders(accessToken),
  })
}

export interface TotpFactorSummary {
  id: string
  friendlyName: string
  status: string
}

export async function listTotpFactors(accessToken: string): Promise<TotpFactorSummary[]> {
  const { url } = config()
  const response = await fetch(`${url}/auth/v1/factors`, {
    method: 'GET',
    headers: authHeaders(accessToken),
  })
  const data = await readResponse(response)
  if (!response.ok) {
    throw new Error('Unable to verify authenticator factors')
  }
  const body = asRecord(data)
  const factors = Array.isArray(body.all)
    ? body.all
    : Array.isArray(body.totp)
      ? body.totp
      : Array.isArray(data)
        ? data
        : []
  return factors.flatMap((factor: unknown) => {
    if (typeof factor !== 'object' || factor === null) return []
    const item = factor as Record<string, unknown>
    if (item.factor_type !== 'totp' || typeof item.id !== 'string') return []
    return [
      {
        id: item.id,
        friendlyName: typeof item.friendly_name === 'string' ? item.friendly_name : 'Authenticator',
        status: typeof item.status === 'string' ? item.status : 'unverified',
      },
    ]
  })
}

export async function listVerifiedTotpFactorCount(accessToken: string): Promise<number> {
  const factors = await listTotpFactors(accessToken)
  return factors.filter((factor) => factor.status === 'verified').length
}

export async function enrollTotpFactor(accessToken: string, friendlyName: string) {
  const { url } = config()
  const response = await fetch(`${url}/auth/v1/factors`, {
    method: 'POST',
    headers: authHeaders(accessToken),
    body: JSON.stringify({
      factor_type: 'totp',
      friendly_name: friendlyName.slice(0, 64),
    }),
  })
  const data = await readResponse(response)
  if (!response.ok) throw new Error('Unable to start authenticator enrollment')
  return data
}

export async function challengeTotpFactor(accessToken: string, factorId: string) {
  const { url } = config()
  const response = await fetch(`${url}/auth/v1/factors/${encodeURIComponent(factorId)}/challenge`, {
    method: 'POST',
    headers: authHeaders(accessToken),
    body: '{}',
  })
  const data = await readResponse(response)
  if (!response.ok) throw new Error('Unable to start authenticator verification')
  return data
}

export async function verifyTotpFactor(
  accessToken: string,
  factorId: string,
  challengeId: string,
  code: string,
) {
  const { url } = config()
  const response = await fetch(`${url}/auth/v1/factors/${encodeURIComponent(factorId)}/verify`, {
    method: 'POST',
    headers: authHeaders(accessToken),
    body: JSON.stringify({ challenge_id: challengeId, code }),
  })
  const data = await readResponse(response)
  if (!response.ok) throw new Error('The authenticator code is invalid or expired')
  return parseTokenResponse(data)
}

export async function unenrollTotpFactor(accessToken: string, factorId: string): Promise<void> {
  const { url } = config()
  const response = await fetch(`${url}/auth/v1/factors/${encodeURIComponent(factorId)}`, {
    method: 'DELETE',
    headers: authHeaders(accessToken),
  })
  if (!response.ok) throw new Error('Unable to remove authenticator')
}
