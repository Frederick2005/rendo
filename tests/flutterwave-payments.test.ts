import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createFlutterwaveCheckout,
  handleFlutterwaveCallback,
  handleFlutterwaveWebhook,
} from '../apps/web/src/server/payments/flutterwave.server'
import {
  withRendoPaymentRuntime,
  type RuntimeTransaction,
} from '../apps/web/src/server/db.server'

vi.mock('../apps/web/src/server/db.server', () => ({
  withRendoPaymentRuntime: vi.fn(),
}))

const unsafe = vi.fn()
const fakeDatabase = { unsafe } as unknown as RuntimeTransaction
const runtime = vi.mocked(withRendoPaymentRuntime)
const providerFetch = vi.fn<typeof fetch>()

function providerVerification(input: {
  id?: number
  txRef?: string
  amount?: number
  currency?: string
  status?: string
} = {}) {
  return Response.json({
    status: 'success',
    data: {
      id: input.id ?? 123456,
      tx_ref: input.txRef ?? 'rendo-test-reference-123',
      amount: input.amount ?? 25000,
      currency: input.currency ?? 'UGX',
      status: input.status ?? 'successful',
    },
  })
}

function webhookRequest(body: unknown, signature = 'test-webhook-hash') {
  return new Request('https://rendo.example/api/payments/flutterwave/webhook', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'verif-hash': signature,
    },
    body: JSON.stringify(body),
  })
}

describe('Flutterwave subscription payments', () => {
  beforeEach(() => {
    vi.stubEnv('FLW_ENVIRONMENT', 'test')
    vi.stubEnv('FLW_SECRET_KEY', 'FLWSECK_TEST-rendo-unit-test-key')
    vi.stubEnv('FLW_SECRET_HASH', 'test-webhook-hash')
    vi.stubEnv('PAYMENTS_LIVE_ENABLED', 'false')
    vi.stubEnv('APP_BASE_URL', 'https://rendo.example')
    vi.stubGlobal('fetch', providerFetch)
    providerFetch.mockReset()
    unsafe.mockReset()
    runtime.mockReset()
    runtime.mockImplementation(async (operation) => operation(fakeDatabase))
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it('creates a hosted UGX checkout using server-owned transaction values', async () => {
    providerFetch.mockResolvedValue(
      Response.json({
        status: 'success',
        data: { link: 'https://checkout.flutterwave.com/v3/hosted/pay/test-link' },
      }),
    )

    const checkoutUrl = await createFlutterwaveCheckout({
      txRef: 'rendo-test-reference-123',
      amountMinor: 25000,
      currencyCode: 'UGX',
      invoiceNumber: 'REN-2027-0001',
      customerName: 'Demo Owner',
      customerEmail: 'owner@example.test',
      customerPhone: '+256700123456',
      redirectUrl: 'https://rendo.example/api/payments/flutterwave/callback',
    })

    expect(checkoutUrl).toBe('https://checkout.flutterwave.com/v3/hosted/pay/test-link')
    expect(providerFetch).toHaveBeenCalledTimes(1)
    const init = providerFetch.mock.calls[0]?.[1]
    expect(JSON.parse(String(init?.body))).toMatchObject({
      tx_ref: 'rendo-test-reference-123',
      amount: 25000,
      currency: 'UGX',
      payment_options: 'card,mobilemoneyuganda',
    })
    expect(new Headers(init?.headers).get('authorization')).toBe(
      'Bearer FLWSECK_TEST-rendo-unit-test-key',
    )
  })

  it('rejects an invalid webhook signature before contacting Flutterwave', async () => {
    const response = await handleFlutterwaveWebhook(
      webhookRequest({ event: 'charge.completed', data: { id: 123456 } }, 'wrong-hash'),
    )

    expect(response.status).toBe(401)
    expect(providerFetch).not.toHaveBeenCalled()
    expect(unsafe).not.toHaveBeenCalled()
  })

  it('rejects an oversized webhook even when Content-Length is absent', async () => {
    const response = await handleFlutterwaveWebhook(
      new Request('https://rendo.example/api/payments/flutterwave/webhook', {
        method: 'POST',
        headers: { 'verif-hash': 'test-webhook-hash' },
        body: 'x'.repeat(16_385),
      }),
    )

    expect(response.status).toBe(413)
    expect(providerFetch).not.toHaveBeenCalled()
  })

  it('verifies provider details before recording a successful payment', async () => {
    providerFetch.mockResolvedValue(providerVerification())
    unsafe
      .mockResolvedValueOnce([
        { amount_minor: 25000, currency_code: 'UGX', provider_key: 'flutterwave' },
      ])
      .mockResolvedValueOnce([{ payment_id: '00000000-0000-4000-8000-000000000001' }])

    const response = await handleFlutterwaveWebhook(
      webhookRequest({ event: 'charge.completed', data: { id: 123456 } }),
    )

    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({ received: true, status: 'successful' })
    expect(providerFetch).toHaveBeenCalledWith(
      'https://api.flutterwave.com/v3/transactions/123456/verify',
      expect.objectContaining({ method: 'GET' }),
    )
    expect(unsafe).toHaveBeenCalledTimes(2)
    expect(runtime).toHaveBeenCalledWith(expect.any(Function), true, 'flutterwave')
  })

  it('does not settle a payment when the verified amount differs from the invoice attempt', async () => {
    providerFetch.mockResolvedValue(providerVerification({ amount: 25001 }))
    unsafe.mockResolvedValueOnce([
      { amount_minor: 25000, currency_code: 'UGX', provider_key: 'flutterwave' },
    ])

    const response = await handleFlutterwaveWebhook(
      webhookRequest({ event: 'charge.completed', data: { id: 123456 } }),
    )

    expect(response.status).toBe(503)
    expect(unsafe).toHaveBeenCalledTimes(1)
  })

  it('redirects callbacks to the configured application origin, not the request Host', async () => {
    providerFetch.mockResolvedValue(providerVerification())
    unsafe
      .mockResolvedValueOnce([
        { amount_minor: 25000, currency_code: 'UGX', provider_key: 'flutterwave' },
      ])
      .mockResolvedValueOnce([{ payment_id: '00000000-0000-4000-8000-000000000001' }])

    const response = await handleFlutterwaveCallback(
      new Request(
        'https://attacker.example/api/payments/flutterwave/callback?transaction_id=123456',
      ),
    )

    expect(response.status).toBe(303)
    expect(response.headers.get('location')).toBe('https://rendo.example/?payment=verified')
  })
})
