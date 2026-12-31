import { useState, type FormEvent } from 'react'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'

type Mode =
  'sign-in' | 'sign-up' | 'verify-signup' | 'request-reset' | 'verify-reset' | 'set-password'

interface ApiResult {
  [key: string]: unknown
}

interface TotpFactor {
  id: string
  friendlyName: string
  status: string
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
  return data as ApiResult
}

export const Route = createFileRoute('/sign-in')({
  component: SignInPage,
})

function SignInPage() {
  const navigate = useNavigate()
  const [mode, setMode] = useState<Mode>('sign-in')
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [factors, setFactors] = useState<TotpFactor[]>([])
  const [factorId, setFactorId] = useState('')
  const [challengeId, setChallengeId] = useState('')
  const [mfaCode, setMfaCode] = useState('')
  const [mfaPending, setMfaPending] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  async function beginMfaIfRequired() {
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
    const verified = listed.filter((item) => item.status === 'verified')
    const firstFactor = verified[0]
    if (!firstFactor) {
      await navigate({ to: '/' })
      return
    }
    setFactors(verified)
    setFactorId(firstFactor.id)
    const challenge = await postAuth('mfa-challenge', { factorId: firstFactor.id })
    if (
      typeof challenge.challenge !== 'object' ||
      challenge.challenge === null ||
      !('id' in challenge.challenge) ||
      typeof challenge.challenge.id !== 'string'
    ) {
      throw new Error('Could not start authenticator verification')
    }
    setChallengeId(challenge.challenge.id)
    setMfaPending(true)
    setMessage('Enter the code from your authenticator app to finish signing in.')
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setMessage('')
    try {
      if (mode === 'sign-in') {
        await postAuth('sign-in', { identifier, password })
        await beginMfaIfRequired()
      } else if (mode === 'sign-up') {
        await postAuth('sign-up', { identifier, password })
        setMode('verify-signup')
        setMessage(
          'If registration is permitted, a verification code has been sent to your contact.',
        )
      } else if (mode === 'verify-signup') {
        await postAuth('verify-signup', { identifier, token: code })
        await navigate({ to: '/' })
      } else if (mode === 'request-reset') {
        await postAuth('request-password-reset', { identifier })
        setMode('verify-reset')
        setMessage('If the account exists, password recovery instructions have been sent.')
      } else if (mode === 'verify-reset') {
        await postAuth('verify-password-reset', { identifier, token: code })
        setMode('set-password')
        setMessage('Verification complete. Choose a new password.')
      } else if (mode === 'set-password') {
        await postAuth('update-password', { newPassword })
        await navigate({ to: '/' })
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The request could not be completed')
    } finally {
      setBusy(false)
    }
  }

  async function handleMfaSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await postAuth('mfa-verify', { factorId, challengeId, code: mfaCode })
      if (factors.length < 2) {
        setMessage(
          'Sign-in is verified. Privileged operations require two verified authenticators; add a backup in Security settings.',
        )
        return
      }
      const attestation = await fetch('/api/commands', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'attest-mfa' }),
      })
      if (attestation.status === 400 || attestation.status === 403) {
        setMessage(
          'Your sign-in is verified. Add a second authenticator to unlock privileged school operations.',
        )
        return
      }
      if (!attestation.ok) {
        throw new Error(
          'Sign-in succeeded, but the security attestation could not be recorded. Please try again.',
        )
      }
      await navigate({ to: '/' })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Authenticator verification failed')
    } finally {
      setBusy(false)
    }
  }

  async function changeFactor(nextId: string) {
    setFactorId(nextId)
    setChallengeId('')
    setMfaCode('')
    setError('')
    setBusy(true)
    try {
      const challenge = await postAuth('mfa-challenge', { factorId: nextId })
      if (
        typeof challenge.challenge !== 'object' ||
        challenge.challenge === null ||
        !('id' in challenge.challenge) ||
        typeof challenge.challenge.id !== 'string'
      ) {
        throw new Error('Could not start authenticator verification')
      }
      setChallengeId(challenge.challenge.id)
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Could not start authenticator verification',
      )
    } finally {
      setBusy(false)
    }
  }

  const title =
    mode === 'sign-in'
      ? 'Welcome back'
      : mode === 'sign-up'
        ? 'Create your account'
        : mode === 'verify-signup'
          ? 'Verify your contact'
          : mode === 'request-reset'
            ? 'Reset your password'
            : mode === 'verify-reset'
              ? 'Verify password reset'
              : 'Choose a new password'

  return (
    <main className="auth-page">
      <section className="auth-card">
        <a className="auth-brand" href="/">
          rendo<span>.</span>
        </a>
        <div className="eyebrow">SECURE SCHOOL WORKSPACE</div>
        <h1>{mfaPending ? 'Two-factor verification' : title}</h1>
        <p className="auth-description">
          {mfaPending
            ? 'Use one of your verified authenticator apps. Your second authenticator can be used as a backup.'
            : 'Sign in with your registered email address or phone number and password.'}
        </p>

        {mfaPending ? (
          <form onSubmit={handleMfaSubmit} className="auth-form">
            {factors.length > 1 && (
              <label>
                Authenticator
                <select
                  value={factorId}
                  onChange={(event) => void changeFactor(event.target.value)}
                >
                  {factors.map((factor) => (
                    <option key={factor.id} value={factor.id}>
                      {factor.friendlyName}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              Authenticator code
              <input
                autoComplete="one-time-code"
                inputMode="numeric"
                pattern="[0-9]{6,8}"
                maxLength={8}
                value={mfaCode}
                onChange={(event) => setMfaCode(event.target.value)}
                required
              />
            </label>
            <button className="auth-primary" disabled={busy || challengeId.length === 0}>
              {busy ? 'Verifying…' : 'Verify and continue'}
            </button>
            <p className="auth-footnote">
              Need to add or replace an authenticator?{' '}
              <Link to="/account/security">Open security settings</Link>.
            </p>
          </form>
        ) : (
          <form onSubmit={handleSubmit} className="auth-form">
            {mode !== 'set-password' && (
              <label>
                Email address or phone number
                <input
                  autoComplete="username"
                  type="text"
                  placeholder="name@school.ug or +2567…"
                  value={identifier}
                  onChange={(event) => setIdentifier(event.target.value)}
                  required
                />
              </label>
            )}

            {(mode === 'sign-in' || mode === 'sign-up') && (
              <label>
                Password
                <input
                  autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'}
                  type="password"
                  minLength={mode === 'sign-up' ? 12 : 1}
                  maxLength={128}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                />
              </label>
            )}

            {(mode === 'verify-signup' || mode === 'verify-reset') && (
              <label>
                Verification code
                <input
                  autoComplete="one-time-code"
                  inputMode="numeric"
                  pattern="[0-9]{6,8}"
                  maxLength={8}
                  value={code}
                  onChange={(event) => setCode(event.target.value)}
                  required
                />
              </label>
            )}

            {mode === 'set-password' && (
              <label>
                New password
                <input
                  autoComplete="new-password"
                  type="password"
                  minLength={12}
                  maxLength={128}
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                  required
                />
              </label>
            )}

            <button className="auth-primary" disabled={busy}>
              {busy
                ? 'Please wait…'
                : mode === 'sign-in'
                  ? 'Sign in'
                  : mode === 'sign-up'
                    ? 'Create account'
                    : mode === 'verify-signup'
                      ? 'Verify account'
                      : mode === 'request-reset'
                        ? 'Send recovery code'
                        : mode === 'verify-reset'
                          ? 'Verify recovery code'
                          : 'Update password'}
            </button>
          </form>
        )}

        {message && <p className="auth-message">{message}</p>}
        {error && (
          <p className="auth-error" role="alert">
            {error}
          </p>
        )}

        {!mfaPending && mode === 'sign-in' && (
          <div className="auth-links">
            <button
              type="button"
              onClick={() => {
                setMode('request-reset')
                setError('')
                setMessage('')
              }}
            >
              Forgot password?
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('sign-up')
                setError('')
                setMessage('')
              }}
            >
              Create account
            </button>
          </div>
        )}
        {!mfaPending && mode !== 'sign-in' && (
          <div className="auth-links">
            <button
              type="button"
              onClick={() => {
                setMode('sign-in')
                setError('')
                setMessage('')
              }}
            >
              Back to sign in
            </button>
          </div>
        )}

        <div className="auth-divider" />
        <p className="auth-footnote">
          Account access is granted through verified school membership and permissions. Creating an
          account does not grant access to a school.
        </p>
        <Link to="/" className="auth-back">
          Return to demo workspace
        </Link>
      </section>
    </main>
  )
}
