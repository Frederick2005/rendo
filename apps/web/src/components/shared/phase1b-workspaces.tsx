import { useCallback, useEffect, useState } from 'react'
import { useWorkspace } from './app-shell'
import {
  apiNumber,
  apiRows,
  apiString,
  isApiRecord,
  postWorkspaceCommand,
  type ApiRecord,
} from './workspace-api'

function formatDate(value: unknown): string {
  if (typeof value !== 'string' || !value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? '—'
    : new Intl.DateTimeFormat('en-UG', { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

function formatMoney(amount: unknown, currency: unknown): string {
  const value = apiNumber(amount)
  const code = apiString(currency, 'UGX').trim()
  try {
    return new Intl.NumberFormat('en-UG', {
      style: 'currency',
      currency: code,
      maximumFractionDigits: code === 'UGX' ? 0 : 2,
    }).format(value / (code === 'UGX' ? 1 : 100))
  } catch {
    return `${code} ${value.toLocaleString('en-UG')}`
  }
}

function AccessMessage({ error }: { error: string }) {
  return (
    <div className="workspace-notice workspace-notice-warning" role="status">
      <strong>Owner access required</strong>
      <span>
        Sign in with an authorized school account to manage these records. Public demo access is
        read-only. {error}
      </span>
      <a href="/sign-in">Sign in</a>
    </div>
  )
}

export function ModulesWorkspace() {
  const { school, schoolId } = useWorkspace()
  const [modules, setModules] = useState<ApiRecord[]>([])
  const [readOnlyDemo, setReadOnlyDemo] = useState(false)
  const [loading, setLoading] = useState(true)
  const [busyModule, setBusyModule] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const load = useCallback(async () => {
    if (!schoolId) return
    try {
      const result = await postWorkspaceCommand('get-school-modules', { schoolId })
      setModules(apiRows(result))
      setReadOnlyDemo(false)
    } catch {
      try {
        const response = await fetch(`/api/demo-modules?schoolId=${encodeURIComponent(schoolId)}`, {
          headers: { Accept: 'application/json' },
          cache: 'no-store',
        })
        const data: unknown = await response.json()
        if (!response.ok || !isApiRecord(data)) throw new Error('Demo modules could not be loaded')
        setModules(apiRows(data.modules))
        setReadOnlyDemo(true)
        setError('')
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Could not load module settings')
      }
    } finally {
      setLoading(false)
    }
  }, [schoolId])

  useEffect(() => {
    let active = true
    void Promise.resolve().then(() => {
      if (active) return load()
    })
    return () => {
      active = false
    }
  }, [load])

  async function refresh() {
    setLoading(true)
    setError('')
    await load()
  }

  async function toggleModule(module: ApiRecord) {
    if (!schoolId || readOnlyDemo) return
    const moduleKey = apiString(module.module_key)
    setBusyModule(moduleKey)
    setError('')
    setMessage('')
    try {
      await postWorkspaceCommand('set-school-module', {
        schoolId,
        moduleKey,
        enabled: !module.enabled,
      })
      setMessage(`${apiString(module.name, moduleKey)} was updated.`)
      await load()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Module update failed')
    } finally {
      setBusyModule('')
    }
  }

  return (
    <section className="module-workspace">
      <div className="module-heading">
        <div>
          <div className="module-eyebrow">SCHOOL CONFIGURATION</div>
          <h1>Modules</h1>
          <p>
            Enable the capabilities your school needs. Core modules stay enabled, and optional
            modules must be included in the current subscription plan.
          </p>
          {school && <span className="workspace-school-label">{school.school_name}</span>}
        </div>
        <button
          className="workspace-button workspace-button-secondary"
          onClick={() => void refresh()}
          disabled={loading}
        >
          Refresh
        </button>
      </div>
      {readOnlyDemo && (
        <div className="workspace-notice">
          This public demo reads module settings directly from Supabase. Changes require an
          authenticated school-owner membership.
        </div>
      )}
      {message && <div className="workspace-notice workspace-notice-success">{message}</div>}
      {error &&
      (error.includes('permission') ||
        error.includes('authenticated') ||
        error.includes('AAL2') ||
        error.includes('two-factor')) ? (
        <AccessMessage error={error} />
      ) : error ? (
        <div className="workspace-notice workspace-notice-error">{error}</div>
      ) : null}
      {loading ? (
        <div className="module-empty">Loading module settings from Supabase…</div>
      ) : modules.length === 0 ? (
        <div className="module-empty">
          No module catalogue records were returned for this school.
        </div>
      ) : (
        <div className="phase1b-card-grid">
          {modules.map((module) => {
            const key = apiString(module.module_key)
            const core = module.is_core === true
            const enabled = module.enabled === true
            const entitled = module.plan_entitled === true
            const dependencies = Array.isArray(module.dependencies)
              ? module.dependencies.filter((item): item is string => typeof item === 'string')
              : []
            return (
              <article className="phase1b-card" key={key}>
                <div className="phase1b-card-topline">
                  <span
                    className={enabled ? 'workspace-pill workspace-pill-success' : 'workspace-pill'}
                  >
                    {enabled ? 'Enabled' : 'Disabled'}
                  </span>
                  <span className="phase1b-card-key">
                    {core ? 'Core module' : entitled ? 'Included in plan' : 'Not in plan'}
                  </span>
                </div>
                <h2>{apiString(module.name, key)}</h2>
                <p>{apiString(module.description, 'No module description is available.')}</p>
                {dependencies.length > 0 && (
                  <small className="phase1b-dependencies">
                    Requires: {dependencies.join(', ')}
                  </small>
                )}
                <div className="phase1b-card-footer">
                  <button
                    className={
                      enabled ? 'workspace-button workspace-button-secondary' : 'workspace-button'
                    }
                    disabled={readOnlyDemo || core || !entitled || busyModule === key || loading}
                    onClick={() => void toggleModule(module)}
                  >
                    {busyModule === key ? 'Saving…' : enabled ? 'Disable module' : 'Enable module'}
                  </button>
                  {readOnlyDemo && <small>Public demo is read-only.</small>}
                  {core && <small>Core modules cannot be disabled.</small>}
                  {!core && !entitled && (
                    <small>Upgrade the subscription to enable this module.</small>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}

export function BillingWorkspace() {
  const { school, schoolId } = useWorkspace()
  const [subscription, setSubscription] = useState<ApiRecord | null>(null)
  const [readOnlyDemo, setReadOnlyDemo] = useState(false)
  const [invoices, setInvoices] = useState<ApiRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [customerName, setCustomerName] = useState('')
  const [customerEmail, setCustomerEmail] = useState('')
  const [customerPhone, setCustomerPhone] = useState('')
  const [selectedInvoiceId, setSelectedInvoiceId] = useState('')

  const load = useCallback(async () => {
    if (!schoolId) return
    try {
      const [subscriptionResult, invoiceResult] = await Promise.all([
        postWorkspaceCommand('get-school-subscription', { schoolId }),
        postWorkspaceCommand('list-subscription-invoices', { schoolId }),
      ])
      setSubscription(isApiRecord(subscriptionResult) ? subscriptionResult : null)
      setInvoices(apiRows(invoiceResult))
      setReadOnlyDemo(false)
    } catch {
      try {
        const response = await fetch(
          `/api/demo-subscription?schoolId=${encodeURIComponent(schoolId)}`,
          {
            headers: { Accept: 'application/json' },
            cache: 'no-store',
          },
        )
        const data: unknown = await response.json()
        if (!response.ok || !isApiRecord(data) || !isApiRecord(data.subscription)) {
          throw new Error('Demo subscription could not be loaded')
        }
        setSubscription(data.subscription)
        setInvoices([])
        setReadOnlyDemo(true)
        setError('')
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Could not load billing information')
      }
    } finally {
      setLoading(false)
    }
  }, [schoolId])

  useEffect(() => {
    let active = true
    void Promise.resolve().then(() => {
      if (active) return load()
    })
    return () => {
      active = false
    }
  }, [load])

  async function refresh() {
    setLoading(true)
    setError('')
    await load()
  }

  async function issueInvoice() {
    if (!schoolId) return
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const result = await postWorkspaceCommand('issue-subscription-invoice', { schoolId })
      if (isApiRecord(result) && typeof result.invoice_number === 'string') {
        setMessage(`Invoice ${result.invoice_number} was issued.`)
      } else {
        setMessage('Invoice request completed.')
      }
      await load()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not issue subscription invoice')
    } finally {
      setBusy(false)
    }
  }

  async function payInvoice() {
    if (!schoolId || !selectedInvoiceId) return
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const result = await postWorkspaceCommand('create-subscription-checkout', {
        schoolId,
        invoiceId: selectedInvoiceId,
        idempotencyKey: crypto.randomUUID(),
        customerName,
        customerEmail,
        customerPhone,
      })
      if (!isApiRecord(result) || typeof result.checkoutUrl !== 'string') {
        throw new Error('Checkout link was not returned')
      }
      window.location.assign(result.checkoutUrl)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not start payment checkout')
      setBusy(false)
    }
  }

  const planAmount = apiNumber(subscription?.amount_minor)
  const planCurrency = apiString(subscription?.currency_code, 'UGX')
  const selectedInvoice = invoices.find((invoice) => invoice.invoice_id === selectedInvoiceId)

  return (
    <section className="module-workspace">
      <div className="module-heading">
        <div>
          <div className="module-eyebrow">SCHOOL SUBSCRIPTION</div>
          <h1>Subscription & billing</h1>
          <p>
            Manage Rendo subscription invoices. School fee collections are separate and are not held
            by Rendo.
          </p>
          {school && <span className="workspace-school-label">{school.school_name}</span>}
        </div>
        <button
          className="workspace-button workspace-button-secondary"
          onClick={() => void refresh()}
          disabled={loading}
        >
          Refresh
        </button>
      </div>
      {readOnlyDemo && (
        <div className="workspace-notice">
          Public demo subscription data is loaded from Supabase. Billing changes require an
          authenticated school-owner membership.
        </div>
      )}
      {message && <div className="workspace-notice workspace-notice-success">{message}</div>}
      {error &&
      (error.includes('permission') ||
        error.includes('authenticated') ||
        error.includes('AAL2') ||
        error.includes('two-factor')) ? (
        <AccessMessage error={error} />
      ) : error ? (
        <div className="workspace-notice workspace-notice-error">{error}</div>
      ) : null}
      {loading ? (
        <div className="module-empty">Loading subscription data from Supabase…</div>
      ) : subscription ? (
        <>
          <div className="phase1b-summary-grid">
            <article className="phase1b-summary-card">
              <span>Current plan</span>
              <strong>
                {apiString(subscription.plan_name, apiString(subscription.plan_key, '—'))}
              </strong>
              <small>
                {formatMoney(planAmount, planCurrency)} · {apiString(subscription.billing_interval)}
              </small>
            </article>
            <article className="phase1b-summary-card">
              <span>Effective status</span>
              <strong>
                {apiString(subscription.effective_status, apiString(subscription.status))}
              </strong>
              <small>Subscription status is evaluated against its billing dates.</small>
            </article>
            <article className="phase1b-summary-card">
              <span>Current period ends</span>
              <strong>{formatDate(subscription.current_period_end)}</strong>
              <small>Grace end: {formatDate(subscription.grace_ends_at)}</small>
            </article>
          </div>

          <div className="phase1b-panel">
            <div className="phase1b-panel-heading">
              <div>
                <h2>Invoices</h2>
                <p>Invoices are generated from the plan price stored in the database.</p>
              </div>
              <button
                className="workspace-button"
                onClick={() => void issueInvoice()}
                disabled={busy || readOnlyDemo || planAmount <= 0}
              >
                {busy ? 'Working…' : 'Generate renewal invoice'}
              </button>
            </div>
            {planAmount <= 0 && (
              <div className="workspace-notice">
                This demo plan is free. No subscription payment is due for this school.
              </div>
            )}
            {invoices.length === 0 ? (
              <div className="module-empty">No subscription invoices have been issued.</div>
            ) : (
              <div className="phase1b-table-wrap">
                <table className="phase1b-table">
                  <thead>
                    <tr>
                      <th>Invoice</th>
                      <th>Amount</th>
                      <th>Due</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {invoices.map((invoice) => {
                      const id = apiString(invoice.invoice_id)
                      const payable =
                        ['issued', 'overdue'].includes(apiString(invoice.status)) &&
                        apiNumber(invoice.amount_minor) > 0
                      return (
                        <tr key={id}>
                          <td>
                            <strong>{apiString(invoice.invoice_number)}</strong>
                          </td>
                          <td>{formatMoney(invoice.amount_minor, invoice.currency_code)}</td>
                          <td>{formatDate(invoice.due_at)}</td>
                          <td>
                            <span className="workspace-pill">{apiString(invoice.status)}</span>
                          </td>
                          <td>
                            {payable ? (
                              <button
                                className="workspace-button workspace-button-small"
                                onClick={() => setSelectedInvoiceId(id)}
                              >
                                {selectedInvoiceId === id ? 'Selected' : 'Pay invoice'}
                              </button>
                            ) : (
                              <span>—</span>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {selectedInvoice && (
            <div className="phase1b-panel">
              <div className="phase1b-panel-heading">
                <div>
                  <h2>Secure checkout</h2>
                  <p>
                    {apiString(selectedInvoice.invoice_number)} ·{' '}
                    {formatMoney(selectedInvoice.amount_minor, selectedInvoice.currency_code)}
                  </p>
                </div>
              </div>
              <div className="phase1b-form-grid">
                <label>
                  Billing name
                  <input
                    value={customerName}
                    onChange={(event) => setCustomerName(event.target.value)}
                    autoComplete="name"
                  />
                </label>
                <label>
                  Billing email
                  <input
                    type="email"
                    value={customerEmail}
                    onChange={(event) => setCustomerEmail(event.target.value)}
                    autoComplete="email"
                  />
                </label>
                <label>
                  Phone number (E.164)
                  <input
                    value={customerPhone}
                    onChange={(event) => setCustomerPhone(event.target.value)}
                    placeholder="+256…"
                    autoComplete="tel"
                  />
                </label>
              </div>
              <div className="phase1b-actions">
                <button
                  className="workspace-button"
                  onClick={() => void payInvoice()}
                  disabled={
                    busy ||
                    !customerName.trim() ||
                    !customerEmail.trim() ||
                    !/^\+[1-9]\d{7,14}$/.test(customerPhone)
                  }
                >
                  {busy ? 'Preparing checkout…' : 'Continue to Flutterwave'}
                </button>
                <button
                  className="workspace-button workspace-button-secondary"
                  onClick={() => setSelectedInvoiceId('')}
                  disabled={busy}
                >
                  Cancel
                </button>
              </div>
              <small className="phase1b-muted">
                Flutterwave test mode must be configured on the server. Live payments remain
                disabled.
              </small>
            </div>
          )}
        </>
      ) : (
        <div className="module-empty">No subscription record is available for this school.</div>
      )}
    </section>
  )
}

export function SupportAccessWorkspace() {
  const { school, schoolId } = useWorkspace()
  const [requests, setRequests] = useState<ApiRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState('')
  const [reason, setReason] = useState('The approved support work is complete.')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const load = useCallback(async () => {
    if (!schoolId) return
    try {
      setRequests(apiRows(await postWorkspaceCommand('list-support-access-requests', { schoolId })))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load support requests')
    } finally {
      setLoading(false)
    }
  }, [schoolId])

  useEffect(() => {
    let active = true
    void Promise.resolve().then(() => {
      if (active) return load()
    })
    return () => {
      active = false
    }
  }, [load])

  async function refresh() {
    setLoading(true)
    setError('')
    await load()
  }

  async function approve(requestId: string) {
    if (!schoolId) return
    setBusyId(requestId)
    setError('')
    setMessage('')
    try {
      await postWorkspaceCommand('approve-support-access', { schoolId, requestId })
      setMessage(
        'Support access approved. It is read-only and expires within the requested four-hour maximum.',
      )
      await load()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not approve support access')
    } finally {
      setBusyId('')
    }
  }

  async function revoke(grantId: string) {
    if (!schoolId) return
    setBusyId(grantId)
    setError('')
    setMessage('')
    try {
      await postWorkspaceCommand('revoke-support-access', { schoolId, grantId, reason })
      setMessage('Support access revoked.')
      await load()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not revoke support access')
    } finally {
      setBusyId('')
    }
  }

  return (
    <section className="module-workspace">
      <div className="module-heading">
        <div>
          <div className="module-eyebrow">PRIVACY & SUPPORT</div>
          <h1>Support access</h1>
          <p>
            School owners approve time-limited, read-only support access. Every support read is
            audited.
          </p>
          {school && <span className="workspace-school-label">{school.school_name}</span>}
        </div>
        <button
          className="workspace-button workspace-button-secondary"
          onClick={() => void refresh()}
          disabled={loading}
        >
          Refresh
        </button>
      </div>
      {message && <div className="workspace-notice workspace-notice-success">{message}</div>}
      {error &&
      (error.includes('permission') ||
        error.includes('authenticated') ||
        error.includes('AAL2') ||
        error.includes('two-factor')) ? (
        <AccessMessage error={error} />
      ) : error ? (
        <div className="workspace-notice workspace-notice-error">{error}</div>
      ) : null}
      <div className="phase1b-panel">
        <h2>Support access requests</h2>
        {loading ? (
          <div className="module-empty">Loading requests…</div>
        ) : requests.length === 0 ? (
          <div className="module-empty">There are no support access requests for this school.</div>
        ) : (
          <div className="phase1b-request-list">
            {requests.map((request) => {
              const requestId = apiString(request.request_id)
              const grantId = apiString(request.grant_id)
              const revoked = Boolean(request.grant_revoked_at)
              return (
                <article className="phase1b-request" key={requestId}>
                  <div className="phase1b-card-topline">
                    <span className="workspace-pill">{apiString(request.status)}</span>
                    <span>{formatDate(request.created_at)}</span>
                  </div>
                  <h3>{apiString(request.reason)}</h3>
                  <p>Scope: {Array.isArray(request.scope) ? request.scope.join(', ') : '—'}</p>
                  <p>Requested duration: {apiNumber(request.requested_duration_minutes)} minutes</p>
                  {grantId && <p>Grant expires: {formatDate(request.grant_expires_at)}</p>}
                  {request.status === 'pending' && (
                    <button
                      className="workspace-button"
                      onClick={() => void approve(requestId)}
                      disabled={busyId === requestId}
                    >
                      {busyId === requestId ? 'Approving…' : 'Approve read-only access'}
                    </button>
                  )}
                  {grantId && !revoked && (
                    <div className="phase1b-actions">
                      <input
                        aria-label="Revocation reason"
                        value={reason}
                        onChange={(event) => setReason(event.target.value)}
                      />
                      <button
                        className="workspace-button workspace-button-danger"
                        onClick={() => void revoke(grantId)}
                        disabled={busyId === grantId || reason.trim().length < 5}
                      >
                        {busyId === grantId ? 'Revoking…' : 'Revoke access'}
                      </button>
                    </div>
                  )}
                </article>
              )
            })}
          </div>
        )}
      </div>
    </section>
  )
}

export function DataExportsWorkspace() {
  const { school, schoolId } = useWorkspace()
  const [requests, setRequests] = useState<ApiRecord[]>([])
  const [reason, setReason] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const load = useCallback(async () => {
    if (!schoolId) return
    try {
      setRequests(apiRows(await postWorkspaceCommand('list-school-export-requests', { schoolId })))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load export requests')
    } finally {
      setLoading(false)
    }
  }, [schoolId])

  useEffect(() => {
    let active = true
    void Promise.resolve().then(() => {
      if (active) return load()
    })
    return () => {
      active = false
    }
  }, [load])

  async function refresh() {
    setLoading(true)
    setError('')
    await load()
  }

  async function requestExport() {
    if (!schoolId) return
    setBusy(true)
    setError('')
    setMessage('')
    try {
      await postWorkspaceCommand('request-school-export', { schoolId, reason })
      setReason('')
      setMessage('Your full school data export request was submitted for platform review.')
      await load()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not submit export request')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="module-workspace">
      <div className="module-heading">
        <div>
          <div className="module-eyebrow">DATA PORTABILITY</div>
          <h1>Data exports</h1>
          <p>
            Request a full copy of your school's records. Export requests remain available even if
            subscription access is restricted.
          </p>
          {school && <span className="workspace-school-label">{school.school_name}</span>}
        </div>
        <button
          className="workspace-button workspace-button-secondary"
          onClick={() => void refresh()}
          disabled={loading}
        >
          Refresh
        </button>
      </div>
      {message && <div className="workspace-notice workspace-notice-success">{message}</div>}
      {error &&
      (error.includes('permission') ||
        error.includes('authenticated') ||
        error.includes('AAL2') ||
        error.includes('two-factor')) ? (
        <AccessMessage error={error} />
      ) : error ? (
        <div className="workspace-notice workspace-notice-error">{error}</div>
      ) : null}
      <div className="phase1b-panel">
        <h2>Request a full export</h2>
        <label className="phase1b-wide-label">
          Reason for the request
          <textarea
            rows={3}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Explain why the school needs a full copy of its data."
          />
        </label>
        <div className="phase1b-actions">
          <button
            className="workspace-button"
            onClick={() => void requestExport()}
            disabled={busy || reason.trim().length < 10}
          >
            {busy ? 'Submitting…' : 'Submit export request'}
          </button>
        </div>
        <small className="phase1b-muted">
          A request is reviewed by the platform owner. No response-time promise is made.
        </small>
      </div>
      <div className="phase1b-panel">
        <h2>Previous requests</h2>
        {loading ? (
          <div className="module-empty">Loading export requests…</div>
        ) : requests.length === 0 ? (
          <div className="module-empty">No export requests have been submitted.</div>
        ) : (
          <div className="phase1b-table-wrap">
            <table className="phase1b-table">
              <thead>
                <tr>
                  <th>Requested</th>
                  <th>Reason</th>
                  <th>Status</th>
                  <th>Reviewed</th>
                  <th>Released</th>
                </tr>
              </thead>
              <tbody>
                {requests.map((request) => (
                  <tr key={apiString(request.request_id)}>
                    <td>{formatDate(request.created_at)}</td>
                    <td>{apiString(request.reason)}</td>
                    <td>
                      <span className="workspace-pill">{apiString(request.status)}</span>
                    </td>
                    <td>{formatDate(request.reviewed_at)}</td>
                    <td>{formatDate(request.released_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  )
}
