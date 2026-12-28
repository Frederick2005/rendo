import { describe, expect, it } from 'vitest'
import { healthResponse } from '~/server/health'

describe('health check', () => {
  it('reports ok and nothing else', async () => {
    const response = healthResponse()
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(await response.json()).toEqual({ status: 'ok' })
  })
})
