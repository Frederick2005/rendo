// prettier-ignore
import { describe, expect, it } from 'vitest'
// prettier-ignore
import {
  canTransitionPurchaseOrder,
  validateGoodsReceipt,
  validatePurchaseOrder,
  type GoodsReceipt,
  type PurchaseOrder,
} from '~/modules/inventory/procurement'

// prettier-ignore
const order = (overrides: Partial<PurchaseOrder> = {}): PurchaseOrder => ({
  id: 'po-1',
  schoolId: 'school-1',
  supplierId: 'supplier-1',
  storeId: 'store-1',
  currency: 'UGX',
  state: 'ordered',
  lines: [
    { id: 'line-1', itemId: 'item-1', quantity: 100, unitCostMinor: 2500 },
    { id: 'line-2', itemId: 'item-2', quantity: 50, unitCostMinor: 4000 },
  ],
  ...overrides,
})

// prettier-ignore
const receipt = (overrides: Partial<GoodsReceipt> = {}): GoodsReceipt => ({
  id: 'receipt-1',
  idempotencyKey: 'receive-1',
  schoolId: 'school-1',
  purchaseOrderId: 'po-1',
  receivedAt: '2026-12-02T09:00:00.000Z',
  lines: [{ purchaseOrderLineId: 'line-1', receivedQuantity: 40 }],
  ...overrides,
})

// prettier-ignore
describe('inventory procurement and goods receiving', () => {
  it('validates purchase order identity, currency and lines', () => {
    expect(validatePurchaseOrder(order())).toEqual([])
    const issues = validatePurchaseOrder(order({
      currency: 'ugx',
      lines: [
        { id: 'line-1', itemId: 'item-1', quantity: 0, unitCostMinor: -1 },
        { id: 'line-1', itemId: 'item-2', quantity: 2, unitCostMinor: 10 },
      ],
    }))
    expect(issues.map((issue) => issue.code)).toContain('invalid_currency')
    expect(issues.map((issue) => issue.code)).toContain('invalid_quantity')
    expect(issues.map((issue) => issue.code)).toContain('invalid_cost')
    expect(issues.map((issue) => issue.code)).toContain('duplicate_line')
  })

  it('enforces purchase order lifecycle transitions', () => {
    expect(canTransitionPurchaseOrder('draft', 'submitted')).toBe(true)
    expect(canTransitionPurchaseOrder('approved', 'ordered')).toBe(true)
    expect(canTransitionPurchaseOrder('received', 'ordered')).toBe(false)
  })

  it('accepts a partial goods receipt against an ordered quantity', () => {
    expect(validateGoodsReceipt(order(), receipt(), [])).toEqual([])
  })

  it('allows multiple partial receipts without exceeding the ordered amount', () => {
    const prior = receipt({ lines: [{ purchaseOrderLineId: 'line-1', receivedQuantity: 60 }] })
    const next = receipt({ id: 'receipt-2', idempotencyKey: 'receive-2', lines: [{ purchaseOrderLineId: 'line-1', receivedQuantity: 40 }] })
    expect(validateGoodsReceipt(order(), next, [prior])).toEqual([])
  })

  it('rejects over-receipt and duplicate receipt idempotency keys', () => {
    const prior = receipt({ lines: [{ purchaseOrderLineId: 'line-1', receivedQuantity: 80 }] })
    const next = receipt({ id: 'receipt-2', idempotencyKey: 'receive-1', lines: [{ purchaseOrderLineId: 'line-1', receivedQuantity: 30 }] })
    const issues = validateGoodsReceipt(order(), next, [prior])
    expect(issues.map((issue) => issue.code)).toContain('over_receipt')
    expect(issues.map((issue) => issue.code)).toContain('duplicate_receipt_key')
  })

  it('rejects wrong school/order, invalid timestamps and unknown lines', () => {
    const issues = validateGoodsReceipt(order(), receipt({
      schoolId: 'school-2',
      purchaseOrderId: 'po-2',
      receivedAt: 'invalid',
      lines: [{ purchaseOrderLineId: 'missing-line', receivedQuantity: 1 }],
    }), [])
    expect(issues.map((issue) => issue.code)).toContain('cross_school_receipt')
    expect(issues.map((issue) => issue.code)).toContain('wrong_purchase_order')
    expect(issues.map((issue) => issue.code)).toContain('invalid_receipt_date')
    expect(issues.map((issue) => issue.code)).toContain('unknown_order_line')
  })

  it('rejects receipts against unapproved or cancelled purchase orders', () => {
    expect(validateGoodsReceipt(order({ state: 'approved' }), receipt(), []).map((issue) => issue.code)).toContain('order_not_receivable')
    expect(validateGoodsReceipt(order({ state: 'cancelled' }), receipt(), []).map((issue) => issue.code)).toContain('order_not_receivable')
  })

  it('rejects empty and duplicate receipt lines', () => {
    expect(validateGoodsReceipt(order(), receipt({ lines: [] }), []).map((issue) => issue.code)).toContain('empty_receipt')
    const issues = validateGoodsReceipt(order(), receipt({
      lines: [
        { purchaseOrderLineId: 'line-1', receivedQuantity: 10 },
        { purchaseOrderLineId: 'line-1', receivedQuantity: 10 },
      ],
    }), [])
    expect(issues.map((issue) => issue.code)).toContain('duplicate_receipt_line')
  })
})
