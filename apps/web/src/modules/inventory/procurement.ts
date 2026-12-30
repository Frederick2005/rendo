// prettier-ignore
export type PurchaseOrderState = 'draft' | 'submitted' | 'approved' | 'ordered' | 'partially_received' | 'received' | 'cancelled'

// prettier-ignore
export type PurchaseOrderLine = Readonly<{
  id: string
  itemId: string
  quantity: number
  unitCostMinor: number
}>

// prettier-ignore
export type PurchaseOrder = Readonly<{
  id: string
  schoolId: string
  supplierId: string
  storeId: string
  currency: string
  state: PurchaseOrderState
  lines: readonly PurchaseOrderLine[]
}>

// prettier-ignore
export type GoodsReceiptLine = Readonly<{
  purchaseOrderLineId: string
  receivedQuantity: number
}>

// prettier-ignore
export type GoodsReceipt = Readonly<{
  id: string
  idempotencyKey: string
  schoolId: string
  purchaseOrderId: string
  receivedAt: string
  lines: readonly GoodsReceiptLine[]
}>

// prettier-ignore
export type ProcurementIssueCode =
  | 'missing_identifier'
  | 'invalid_currency'
  | 'empty_order'
  | 'duplicate_line'
  | 'invalid_quantity'
  | 'invalid_cost'
  | 'invalid_transition'
  | 'order_not_receivable'
  | 'cross_school_receipt'
  | 'wrong_purchase_order'
  | 'duplicate_receipt_key'
  | 'duplicate_receipt_id'
  | 'empty_receipt'
  | 'invalid_receipt_date'
  | 'unknown_order_line'
  | 'duplicate_receipt_line'
  | 'over_receipt'

// prettier-ignore
export type ProcurementIssue = Readonly<{ code: ProcurementIssueCode; message: string }>

// prettier-ignore
const transitions: Record<PurchaseOrderState, readonly PurchaseOrderState[]> = {
  draft: ['submitted', 'cancelled'],
  submitted: ['approved', 'draft', 'cancelled'],
  approved: ['ordered', 'cancelled'],
  ordered: ['partially_received', 'received', 'cancelled'],
  partially_received: ['received', 'cancelled'],
  received: [],
  cancelled: [],
}

// prettier-ignore
function validIso(value: string): boolean {
  if (!value.trim()) return false
  const date = new Date(value)
  return Number.isFinite(date.getTime()) && date.toISOString() === value
}

// prettier-ignore
export function validatePurchaseOrder(order: PurchaseOrder): ProcurementIssue[] {
  const issues: ProcurementIssue[] = []
  if (!order.id.trim() || !order.schoolId.trim() || !order.supplierId.trim() || !order.storeId.trim()) {
    issues.push({ code: 'missing_identifier', message: 'Purchase order requires school, supplier, store and order identifiers.' })
  }
  if (!/^[A-Z]{3}$/.test(order.currency)) issues.push({ code: 'invalid_currency', message: 'Currency must be a three-letter uppercase code.' })
  if (order.lines.length === 0) issues.push({ code: 'empty_order', message: 'A purchase order needs at least one line.' })
  const lineIds = new Set<string>()
  for (const line of order.lines) {
    if (!line.id.trim() || !line.itemId.trim()) issues.push({ code: 'missing_identifier', message: 'Each purchase order line needs an item and line identifier.' })
    if (lineIds.has(line.id)) issues.push({ code: 'duplicate_line', message: 'Purchase order line IDs must be unique.' })
    lineIds.add(line.id)
    if (!Number.isSafeInteger(line.quantity) || line.quantity <= 0) issues.push({ code: 'invalid_quantity', message: 'Ordered quantity must be a positive whole base unit.' })
    if (!Number.isSafeInteger(line.unitCostMinor) || line.unitCostMinor < 0) issues.push({ code: 'invalid_cost', message: 'Unit cost must be a non-negative integer in currency minor units.' })
  }
  return issues
}

// prettier-ignore
export function canTransitionPurchaseOrder(from: PurchaseOrderState, to: PurchaseOrderState): boolean {
  return transitions[from].includes(to)
}

// prettier-ignore
export function validateGoodsReceipt(
  order: PurchaseOrder,
  receipt: GoodsReceipt,
  priorReceipts: readonly GoodsReceipt[],
): ProcurementIssue[] {
  const issues: ProcurementIssue[] = []
  if (!receipt.id.trim() || !receipt.idempotencyKey.trim() || !receipt.schoolId.trim()) {
    issues.push({ code: 'missing_identifier', message: 'Goods receipt requires an ID, idempotency key and school.' })
  }
  if (receipt.schoolId !== order.schoolId) issues.push({ code: 'cross_school_receipt', message: 'Goods receipt and purchase order must belong to the same school.' })
  if (receipt.purchaseOrderId !== order.id) issues.push({ code: 'wrong_purchase_order', message: 'Goods receipt references a different purchase order.' })
  if (receipt.lines.length === 0) issues.push({ code: 'empty_receipt', message: 'A goods receipt must contain at least one received line.' })
  if (!['ordered', 'partially_received'].includes(order.state)) {
    issues.push({ code: 'order_not_receivable', message: 'Only ordered or partially received purchase orders can receive goods.' })
  }
  if (!validIso(receipt.receivedAt)) issues.push({ code: 'invalid_receipt_date', message: 'Goods receipt time must be a valid ISO-8601 timestamp.' })
  if (priorReceipts.some((prior) => prior.schoolId === receipt.schoolId && prior.idempotencyKey === receipt.idempotencyKey)) {
    issues.push({ code: 'duplicate_receipt_key', message: 'Goods receipt idempotency key has already been used for this school.' })
  }
  if (priorReceipts.some((prior) => prior.schoolId === receipt.schoolId && prior.id === receipt.id)) {
    issues.push({ code: 'duplicate_receipt_id', message: 'Goods receipt ID already exists for this school.' })
  }

  const lineMap = new Map(order.lines.map((line) => [line.id, line]))
  const seen = new Set<string>()
  for (const line of receipt.lines) {
    if (seen.has(line.purchaseOrderLineId)) {
      issues.push({ code: 'duplicate_receipt_line', message: 'A receipt can contain a purchase order line only once.' })
      continue
    }
    seen.add(line.purchaseOrderLineId)
    const orderedLine = lineMap.get(line.purchaseOrderLineId)
    if (!orderedLine) {
      issues.push({ code: 'unknown_order_line', message: 'Receipt line does not belong to this purchase order.' })
      continue
    }
    if (!Number.isSafeInteger(line.receivedQuantity) || line.receivedQuantity <= 0) {
      issues.push({ code: 'invalid_quantity', message: 'Received quantity must be a positive whole base unit.' })
      continue
    }
    const previouslyReceived = priorReceipts
      .filter((prior) => prior.purchaseOrderId === order.id && prior.schoolId === order.schoolId)
      .flatMap((prior) => prior.lines)
      .filter((priorLine) => priorLine.purchaseOrderLineId === line.purchaseOrderLineId)
      .reduce((total, priorLine) => total + priorLine.receivedQuantity, 0)
    if (previouslyReceived + line.receivedQuantity > orderedLine.quantity) {
      issues.push({ code: 'over_receipt', message: 'Received quantity cannot exceed the ordered quantity.' })
    }
  }
  return issues
}
