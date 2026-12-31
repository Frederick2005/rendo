import { describe, expect, it } from 'vitest'
import {
  calculateStockBalance,
  canPostStockMovements,
  validateStockMovements,
  type StockMovement,
} from '~/modules/inventory/stock-ledger'

const movement = (overrides: Partial<StockMovement> = {}): StockMovement => ({
  id: 'move-1',
  idempotencyKey: 'request-1',
  schoolId: 'school-1',
  itemId: 'item-1',
  storeId: 'store-1',
  kind: 'receipt',
  quantity: 10,
  occurredAt: '2026-12-01T08:00:00.000Z',
  ...overrides,
})

describe('inventory stock ledger', () => {
  it('calculates receipts, issues and returns as immutable movements', () => {
    const movements = [
      movement(),
      movement({
        id: 'move-2',
        idempotencyKey: 'request-2',
        kind: 'issue',
        quantity: 3,
        occurredAt: '2026-12-01T09:00:00.000Z',
      }),
      movement({
        id: 'move-3',
        idempotencyKey: 'request-3',
        kind: 'return',
        quantity: 1,
        occurredAt: '2026-12-01T10:00:00.000Z',
      }),
    ]
    expect(validateStockMovements(movements)).toEqual([])
    expect(calculateStockBalance(movements)).toBe(8)
    expect(canPostStockMovements(movements)).toBe(true)
  })

  it('rejects issues and transfers out that would make stock negative', () => {
    const issues = validateStockMovements([
      movement({ kind: 'receipt', quantity: 2 }),
      movement({
        id: 'move-2',
        idempotencyKey: 'request-2',
        kind: 'transfer_out',
        quantity: 3,
        occurredAt: '2026-12-01T09:00:00.000Z',
      }),
    ])
    expect(issues.map((issue) => issue.code)).toContain('insufficient_stock')
  })

  it('requires adjustment direction and a meaningful reason', () => {
    const issues = validateStockMovements([
      movement({ kind: 'adjustment', adjustmentDirection: undefined, reason: 'no' }),
    ])
    expect(issues.map((issue) => issue.code)).toContain('adjustment_direction_required')
    expect(issues.map((issue) => issue.code)).toContain('adjustment_reason_required')
  })

  it('accepts a documented stock adjustment', () => {
    const movements = [
      movement({ kind: 'receipt', quantity: 5 }),
      movement({
        id: 'move-2',
        idempotencyKey: 'request-2',
        kind: 'adjustment',
        quantity: 2,
        adjustmentDirection: 'decrease',
        reason: 'Damaged stock',
        occurredAt: '2026-12-01T09:00:00.000Z',
      }),
    ]
    expect(validateStockMovements(movements)).toEqual([])
    expect(calculateStockBalance(movements)).toBe(3)
  })

  it('rejects duplicate movement IDs and idempotency keys', () => {
    const issues = validateStockMovements([
      movement(),
      movement({
        id: 'move-1',
        idempotencyKey: 'request-1',
        occurredAt: '2026-12-01T09:00:00.000Z',
      }),
    ])
    expect(issues.map((issue) => issue.code)).toContain('duplicate_movement')
    expect(issues.map((issue) => issue.code)).toContain('duplicate_idempotency_key')
  })

  it('rejects invalid quantities and timestamps', () => {
    const issues = validateStockMovements([
      movement({ quantity: 0 }),
      movement({ id: 'move-2', idempotencyKey: 'request-2', occurredAt: 'not-a-date' }),
    ])
    expect(issues.map((issue) => issue.code)).toContain('invalid_quantity')
    expect(issues.map((issue) => issue.code)).toContain('invalid_timestamp')
  })

  it('rejects mixing stock movements from different tenant, item or store ledgers', () => {
    const issues = validateStockMovements([
      movement(),
      movement({ id: 'move-2', idempotencyKey: 'request-2', storeId: 'store-2' }),
    ])
    expect(issues.map((issue) => issue.code)).toContain('invalid_scope')
  })

  it('sorts movements by occurrence time before applying the ledger', () => {
    const movements = [
      movement({
        id: 'issue',
        idempotencyKey: 'issue',
        kind: 'issue',
        quantity: 4,
        occurredAt: '2026-12-01T10:00:00.000Z',
      }),
      movement({
        id: 'receipt',
        idempotencyKey: 'receipt',
        kind: 'receipt',
        quantity: 5,
        occurredAt: '2026-12-01T08:00:00.000Z',
      }),
    ]
    expect(validateStockMovements(movements)).toEqual([])
    expect(calculateStockBalance(movements)).toBe(1)
  })
})
