import { createHash, timingSafeEqual } from 'node:crypto'
import { withRendoPaymentRuntime } from './db.server'

interface FlutterwaveVerifiedTransaction {
  id: string
  txRef: string
  amountMinor: number
  currencyCode: string
  status: string
  payloadSha256: string
}

function asRecord(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error('Flutterwave returned an invalid response')
  }
  return value as Record<string, unknown>
}

function requiredEnv(name: string): string {
  const value = process.env[name]
  if (!value) throw new Error(`${name} must be configured on the server`)
  return value
}

function flutterwaveSecretKey(): string {
  const key = requiredEnv('FLW_SECRET_KEY')
  const mode = process.env.FLW_ENVIRONMENT ?? 'test'
  if (mode === 'live' && process.env.PAYMENTS_LIVE_ENABLED !== 'true') {
    throw new Error('Live payments have not been enabled by the founder')
  }
  if (mode !== 'live' && !key.startsWith('FLWSECK_TEST-')) {
    throw new Error('Test mode requires a Flutterwave test secret key')
  }
  if (mode === 'live' && key.startsWith('FLWSECK_TEST-')) {
    throw new Error('Live mode requires a live Flutterwave secret key')
  }
  return key
}

function safeEqual(leftValue: string, rightValue: string): boolean {
  const left = Buffer.from(leftValue, 'utf8')
  const right = Buffer.from(rightValue, 'utf8')
  return left.length === right.length && timingSafeEqual(left, right)
}

async function flutterwaveRequest(url: string, init: RequestInit): Promise<unknown> {
  const headers = new Headers(init.headers)
  headers.set('Authorization', `Bearer ${flutterwaveSecretKey()}`)
  headers.set('Content-Type', 'application/json')
  headers.set('Accept', 'application/json')
  const response = await fetch(url, {
    ...init,
    headers,
    signal: AbortSignal.timeout(12_000),
  })
  const text = await response.text()
  let parsed: unknown = null
  try {
    parsed = text ? (JSON.parse(text) as unknown) : null
  } catch {
    throw new Error('Flutterwave returned an unreadable response')
  }
  if (!response.ok) {
    throw new Error('Flutterwave could not process the payment request')
  }
  return parsed
}

export async function createFlutterwaveCheckout(input: {
  txRef: string
  amountMinor: number
  currencyCode: string
  invoiceNumber: string
  customerName: string
  customerEmail: string
  customerPhone: string
  redirectUrl: string
}): Promise<string> {
  if (input.currencyCode !== 'UGX') {
    throw new Error('Flutterwave checkout is currently configured for UGX subscriptions')
  }
  if (!Number.isSafeInteger(input.amountMinor) || input.amountMinor <= 0) {
    throw new Error('Invalid subscription invoice amount')
  }
  const body = await flutterwaveRequest('https://api.flutterwave.com/v3/payments', {
    method: 'POST',
    body: JSON.stringify({
      tx_ref: input.txRef,
      amount: input.amountMinor,
      currency: input.currencyCode,
      redirect_url: input.redirectUrl,
      payment_options: 'card,mobilemoneyuganda',
      customer: {
        name: input.customerName,
        email: input.customerEmail,
        phone_number: input.customerPhone,
      },
      customizations: {
        title: 'Rendo subscription',
        description: `Subscription invoice ${input.invoiceNumber}`,
      },
      meta: {
        invoice_number: input.invoiceNumber,
      },
    }),
  })
  const response = asRecord(body)
  if (response.status !== 'success') {
    throw new Error('Flutterwave did not create a checkout link')
  }
  const data = asRecord(response.data)
  if (
    typeof data.link !== 'string' ||
    !data.link.startsWith('https://checkout.flutterwave.com/v3/hosted/pay/')
  ) {
    throw new Error('Flutterwave returned an invalid checkout link')
  }
  return data.link
}

async function verifyFlutterwaveTransaction(
  transactionId: string,
): Promise<FlutterwaveVerifiedTransaction> {
  if (!/^\d{1,30}$/.test(transactionId)) {
    throw new Error('Invalid Flutterwave transaction identifier')
  }
  const body = await flutterwaveRequest(
    `https://api.flutterwave.com/v3/transactions/${encodeURIComponent(transactionId)}/verify`,
    { method: 'GET' },
  )
  const response = asRecord(body)
  if (response.status !== 'success') {
    throw new Error('Flutterwave transaction verification failed')
  }
  const data = asRecord(response.data)
  if (
    (typeof data.id !== 'number' && typeof data.id !== 'string') ||
    String(data.id) !== transactionId
  ) {
    throw new Error('Flutterwave verification omitted the transaction ID')
  }
  if (
    typeof data.tx_ref !== 'string' ||
    typeof data.status !== 'string' ||
    typeof data.currency !== 'string' ||
    typeof data.amount !== 'number' ||
    !Number.isSafeInteger(data.amount) ||
    data.amount <= 0
  ) {
    throw new Error('Flutterwave verification returned incomplete transaction details')
  }
  return {
    id: String(data.id),
    txRef: data.tx_ref,
    amountMinor: data.amount,
    currencyCode: data.currency.toUpperCase(),
    status: data.status.toLowerCase(),
    payloadSha256: createHash('sha256').update(JSON.stringify(data)).digest('hex'),
  }
}

async function applyVerifiedPayment(transaction: FlutterwaveVerifiedTransaction) {
  return withRendoPaymentRuntime(
    async (database) => {
      const attempts = await database.unsafe(
        'SELECT * FROM app_private.get_subscription_payment_attempt_for_verification($1)',
        [transaction.txRef],
      )
      const attempt = attempts[0]
      if (!attempt) throw new Error('Subscription payment attempt was not found')
      if (
        Number(attempt.amount_minor) !== transaction.amountMinor ||
        String(attempt.currency_code).trim().toUpperCase() !== transaction.currencyCode ||
        String(attempt.provider_key) !== 'flutterwave'
      ) {
        throw new Error('Verified payment does not match the expected subscription invoice')
      }

      const paymentRows = await database.unsafe(
        'SELECT app_private.mark_subscription_payment_verified($1, $2, $3, $4::bigint, $5, $6) AS payment_id',
        [
          transaction.txRef,
          transaction.id,
          `flutterwave:${transaction.id}:charge.completed`,
          transaction.amountMinor,
          transaction.currencyCode,
          transaction.payloadSha256,
        ],
      )
      const paymentId = paymentRows[0]?.payment_id
      if (typeof paymentId !== 'string') {
        throw new Error('Verified payment could not be recorded')
      }
      return paymentId
    },
    true,
    'flutterwave',
  )
}

export async function verifyAndApplyFlutterwaveTransaction(transactionId: string) {
  const transaction = await verifyFlutterwaveTransaction(transactionId)
  if (transaction.status === 'successful') {
    const paymentId = await applyVerifiedPayment(transaction)
    return { status: 'successful', paymentId }
  }
  if (transaction.status === 'failed' || transaction.status === 'cancelled') {
    await withRendoPaymentRuntime(
      async (database) => {
        await database.unsafe(
          'SELECT app_private.mark_subscription_payment_failed($1, $2, $3, $4, $5)',
          [
            transaction.txRef,
            transaction.id,
            `flutterwave:${transaction.id}:charge.${transaction.status}`,
            transaction.status === 'failed' ? 'charge.failed' : 'charge.cancelled',
            transaction.payloadSha256,
          ],
        )
      },
      true,
      'flutterwave',
    )
  }
  return { status: transaction.status, paymentId: null }
}

async function readWebhookPayload(request: Request): Promise<unknown> {
  const reader = request.body?.getReader()
  if (!reader) throw new Error('Webhook payload is empty')
  const chunks: Uint8Array[] = []
  let totalBytes = 0

  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      totalBytes += value.byteLength
      if (totalBytes > 16_384) {
        await reader.cancel()
        throw new RangeError('Webhook payload is too large')
      }
      chunks.push(value)
    }
  } finally {
    reader.releaseLock()
  }

  const bytes = new Uint8Array(totalBytes)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.byteLength
  }
  return JSON.parse(new TextDecoder().decode(bytes)) as unknown
}

function paymentCallbackLocation(path: string): URL {
  const configuredOrigin = process.env.APP_BASE_URL
  if (!configuredOrigin) throw new Error('APP_BASE_URL must be configured on the server')
  const origin = new URL(configuredOrigin)
  if (
    origin.protocol !== 'https:' &&
    origin.hostname !== 'localhost' &&
    origin.hostname !== '127.0.0.1'
  ) {
    throw new Error('APP_BASE_URL must use HTTPS outside local development')
  }
  return new URL(path, origin)
}

export async function handleFlutterwaveWebhook(request: Request): Promise<Response> {
  const secretHash = process.env.FLW_SECRET_HASH
  if (!secretHash) {
    return Response.json({ error: 'Payment webhook is not configured' }, { status: 503 })
  }
  const contentLengthHeader = request.headers.get('content-length')
  if (contentLengthHeader !== null) {
    const contentLength = Number(contentLengthHeader)
    if (!Number.isSafeInteger(contentLength) || contentLength < 0 || contentLength > 16_384) {
      return Response.json({ error: 'Webhook payload is too large' }, { status: 413 })
    }
  }
  const signature = request.headers.get('verif-hash')
  if (!signature || !safeEqual(signature, secretHash)) {
    return Response.json({ error: 'Invalid payment signature' }, { status: 401 })
  }

  let payload: unknown
  try {
    payload = await readWebhookPayload(request)
  } catch (error) {
    const tooLarge = error instanceof RangeError
    return Response.json(
      { error: tooLarge ? 'Webhook payload is too large' : 'Invalid webhook payload' },
      { status: tooLarge ? 413 : 400 },
    )
  }

  try {
    const event = asRecord(payload)
    if (
      event.event !== 'charge.completed' &&
      event.event !== 'charge.failed' &&
      event.event !== 'charge.cancelled'
    ) {
      return Response.json({ received: true, ignored: true }, { status: 200 })
    }
    const data = asRecord(event.data)
    const transactionId =
      typeof data.id === 'number' || typeof data.id === 'string' ? String(data.id) : ''
    if (!transactionId) {
      return Response.json({ error: 'Missing transaction identifier' }, { status: 400 })
    }

    const result = await verifyAndApplyFlutterwaveTransaction(transactionId)
    return Response.json({ received: true, status: result.status }, { status: 200 })
  } catch {
    return Response.json(
      { error: 'Payment verification is temporarily unavailable' },
      { status: 503 },
    )
  }
}

export async function handleFlutterwaveCallback(request: Request): Promise<Response> {
  const url = new URL(request.url)
  let unverifiedLocation: URL
  try {
    unverifiedLocation = paymentCallbackLocation('/?payment=unverified')
  } catch {
    return Response.json({ error: 'Payment callback is not configured' }, { status: 503 })
  }

  const transactionId = url.searchParams.get('transaction_id')
  if (!transactionId) return Response.redirect(unverifiedLocation, 303)

  try {
    const result = await verifyAndApplyFlutterwaveTransaction(transactionId)
    return Response.redirect(
      paymentCallbackLocation(
        `/?payment=${result.status === 'successful' ? 'verified' : 'pending'}`,
      ),
      303,
    )
  } catch {
    return Response.redirect(paymentCallbackLocation('/account/billing?payment=unverified'), 303)
  }
}
