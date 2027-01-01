import { useCallback, useEffect, useState } from 'react'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'

interface TotpFactor {
  id: string
  friendlyName: string
  status: string
}

interface Enrollment {
  factorId: string
  qrCode: string
  secret: string
  uri: string
  challengeId: string
}

async function postAuth(action: string, payload: Record<string, unknown> = {}) {
  const response = await fetch('/api/auth', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, ...payload }),
  })
  const data: unknown = await response.json()
  if (!response.ok) {
    const message =
      typeof data === 'object' && data !== null && 'error' in data && typeof data.error === 'string'
        ? data.error
        : 'The request could not be completed'
    throw new Error(message)
  }
  return data as Record<string, unknown>
}

async function postCommand(action: string) {
  const response = await fetch('/api/commands', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action }),
  })
  const data: unknown = await response.json()
  if (!response.ok) {
    const message =
      typeof data === 'object' && data !== null && 'error' in data && typeof data.error === 'string'
        ? data.error
        : 'The request could not be completed'
    throw new Error(message)
  }
  return data
}

export const Route = createFileRoute('/account/security')({
  component: AccountSecurityPage,
})

function AccountSecurityPage() {
  const navigate = useNavigate()
  const [factors, setFactors] = useState<TotpFactor[]>([])
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const loadFactors = useCallback(async () => {
    const result = await postAuth('mfa-factors')
    const listed = Array.isArray(result.factors)
      ? result.factors.filter(
          (item): item is TotpFactor =>
            typeof item === 'object' &&
            item !== null &&
            'id' in item &&
            typeof item.id === 'string' &&
            'status' in item &&
            typeof item.status === 'string' &&
            'friendlyName' in item &&
            typeof item.friendlyName === 'string',
        )
      : []
    setFactors(listed)
    return listed.filter((factor) => factor.status === 'verified').length
  }, [])

  useEffect(() => {
    let active = true
    async function initialise() {
      try {
        const response = await fetch('/api/auth', { cache: 'no-store' })
        const data: unknown = await response.json()
        if (
          !response.ok ||
          typeof data !== 'object' ||
          data === null ||
          !('authenticated' in data) ||
          data.authenticated !== true
        ) {
          await navigate({ to: '/sign-in' })
          return
        }
        const count = await loadFactors()
        if (
          active &&
          count >= 2 &&
          'user' in data &&
          typeof data.user === 'object' &&
          data.user !== null &&
          'aal' in data.user &&
          data.user.aal === 'aal2'
        ) {
          await postCommand('attest-mfa')
          setMessage(
            'Two verified authenticators are registered and the security attestation is current.',
          )
        }
      } catch (cause) {
        if (active) {
          setError(cause instanceof Error ? cause.message : 'Could not load security settings')
        }
      } finally {
        if (active) setLoading(false)
      }
    }
    void initialise()
    return () => {
      active = false
    }
  }, [navigate, loadFactors])

  async function beginEnrollment() {
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const friendlyName =
        factors.filter((factor) => factor.status === 'verified').length === 0
          ? 'Primary authenticator'
          : 'Backup authenticator'
      const result = await postAuth('mfa-enroll', { friendlyName })
      if (
        typeof result.factor !== 'object' ||
        result.factor === null ||
        !('id' in result.factor) ||
        typeof result.factor.id !== 'string' ||
        !('totp' in result.factor) ||
        typeof result.factor.totp !== 'object' ||
        result.factor.totp === null
      ) {
        throw new Error('Supabase did not return authenticator enrollment details')
      }
      const totp = result.factor.totp
      if (
        !('qr_code' in totp) ||
        typeof totp.qr_code !== 'string' ||
        !('secret' in totp) ||
        typeof totp.secret !== 'string' ||
        !('uri' in totp) ||
        typeof totp.uri !== 'string'
      ) {
        throw new Error('Supabase did not return a valid TOTP setup')
      }
      const challenge = await postAuth('mfa-challenge', { factorId: result.factor.id })
      if (
        typeof challenge.challenge !== 'object' ||
        challenge.challenge === null ||
        !('id' in challenge.challenge) ||
        typeof challenge.challenge.id !== 'string'
      ) {
        throw new Error('Could not start authenticator verification')
      }
      setEnrollment({
        factorId: result.factor.id,
        qrCode: totp.qr_code,
        secret: totp.secret,
        uri: totp.uri,
        challengeId: challenge.challenge.id,
      })
      setMessage('Scan the QR code, then enter the current code from your authenticator app.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not start authenticator enrollment')
    } finally {
      setBusy(false)
    }
  }

  async function verifyEnrollment() {
    if (!enrollment) return
    setBusy(true)
    setError('')
    try {
      await postAuth('mfa-verify', {
        factorId: enrollment.factorId,
        challengeId: enrollment.challengeId,
        code,
      })
      setEnrollment(null)
      setCode('')
      const count = await loadFactors()
      if (count >= 2) {
        await postCommand('attest-mfa')
        setMessage(
          'Both authenticators are verified. Privileged account actions can now require two-factor assurance.',
        )
      } else {
        setMessage(
          'Primary authenticator verified. Add a second authenticator on a separate device as your backup.',
        )
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Authenticator verification failed')
    } finally {
      setBusy(false)
    }
  }

  const verifiedCount = factors.filter((factor) => factor.status === 'verified').length

  return (
    <main className="auth-page">
      <section className="auth-card auth-card-wide">
        <a className="auth-brand" href="/">
          rendo<span>.</span>
        </a>
        <div className="eyebrow">ACCOUNT SECURITY</div>
        <h1>Two-factor authentication</h1>
        <p className="auth-description">
          Register two independent authenticator apps. Privileged school and platform actions
          require a recent server-verified attestation and an AAL2 session.
        </p>

        {loading ? (
          <p className="auth-message">Loading your security settings…</p>
        ) : (
          <>
            <div className="factor-status">
              <strong>{verifiedCount} of 2 authenticators verified</strong>
              <span>
                {verifiedCount >= 2
                  ? 'Ready for privileged actions'
                  : 'More setup required for privileged actions'}
              </span>
            </div>
            <ul className="factor-list">
              {factors.map((factor) => (
                <li key={factor.id}>
                  <span>{factor.friendlyName}</span>
                  <span
                    className={factor.status === 'verified' ? 'factor-verified' : 'factor-pending'}
                  >
                    {factor.status}
                  </span>
                </li>
              ))}
            </ul>

            {enrollment ? (
              <div className="totp-enrollment">
                <h2>Set up {verifiedCount === 0 ? 'your primary' : 'your backup'} authenticator</h2>
                <p>
                  Scan this QR code with an authenticator app. Keep the setup secret private and do
                  not send it to anyone.
                </p>
                <img
                  className="totp-qr"
                  src={enrollment.qrCode}
                  alt="TOTP authenticator setup QR code"
                />
                <label>
                  Manual setup key
                  <code className="totp-secret">{enrollment.secret}</code>
                </label>
                <label>
                  Six-digit authenticator code
                  <input
                    autoComplete="one-time-code"
                    inputMode="numeric"
                    pattern="[0-9]{6,8}"
                    maxLength={8}
                    value={code}
                    onChange={(event) => setCode(event.target.value)}
                  />
                </label>
                <button
                  className="auth-primary"
                  onClick={() => void verifyEnrollment()}
                  disabled={busy || !/^\d{6,8}$/.test(code)}
                >
                  {busy ? 'Verifying…' : 'Verify authenticator'}
                </button>
                <button
                  className="auth-secondary"
                  onClick={() => {
                    setEnrollment(null)
                    setCode('')
                  }}
                  disabled={busy}
                >
                  Cancel setup
                </button>
              </div>
            ) : verifiedCount < 2 ? (
              <button
                className="auth-primary"
                onClick={() => void beginEnrollment()}
                disabled={busy}
              >
                {busy
                  ? 'Preparing…'
                  : verifiedCount === 0
                    ? 'Add primary authenticator'
                    : 'Add backup authenticator'}
              </button>
            ) : (
              <p className="auth-message">
                Your two verified authenticators are registered. Keep the backup on a separate
                device.
              </p>
            )}
          </>
        )}

        {message && <p className="auth-message">{message}</p>}
        {error && (
          <p className="auth-error" role="alert">
            {error}
          </p>
        )}

        <p className="auth-footnote">
          Rendo uses Supabase TOTP factors. Recovery codes are not issued by this implementation;
          keep both authenticators accessible.
        </p>
        <Link to="/" className="auth-back">
          Return to workspace
        </Link>
      </section>
    </main>
  )
}
