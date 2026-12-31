export type StockMovementKind =
  'receipt' | 'issue' | 'return' | 'transfer_in' | 'transfer_out' | 'adjustment'
export type AdjustmentDirection = 'increase' | 'decrease'

export type StockMovement = Readonly<{
  id: string
  idempotencyKey: string
  schoolId: string
  itemId: string
  storeId: string
  kind: StockMovementKind
  quantity: number
  occurredAt: string
  adjustmentDirection?: AdjustmentDirection | undefined
  reason?: string | undefined
}>

export type StockIssueCode =
  | 'missing_identifier'
  | 'invalid_quantity'
  | 'invalid_timestamp'
  | 'duplicate_movement'
  | 'duplicate_idempotency_key'
  | 'adjustment_direction_required'
  | 'unexpected_adjustment_direction'
  | 'adjustment_reason_required'
  | 'insufficient_stock'
  | 'invalid_scope'

export type StockIssue = Readonly<{ code: StockIssueCode; message: string; movementId: string }>

function movementDelta(movement: StockMovement): number {
  switch (movement.kind) {
    case 'receipt':
    case 'return':
    case 'transfer_in':
      return movement.quantity
    case 'issue':
    case 'transfer_out':
      return -movement.quantity
    case 'adjustment':
      return movement.adjustmentDirection === 'increase' ? movement.quantity : -movement.quantity
  }
}

function validTimestamp(value: string): boolean {
  if (!value.trim()) return false
  const parsed = new Date(value)
  return Number.isFinite(parsed.getTime()) && parsed.toISOString() === value
}

export function validateStockMovements(
  movements: readonly StockMovement[],
  openingBalance = 0,
): StockIssue[] {
  const issues: StockIssue[] = []
  const ids = new Set<string>()
  const idempotencyKeys = new Set<string>()
  let balance = openingBalance
  const scope = movements[0]

  if (!Number.isSafeInteger(openingBalance) || openingBalance < 0) {
    return [
      {
        code: 'invalid_scope',
        message: 'Opening stock must be a non-negative whole base unit.',
        movementId: '',
      },
    ]
  }

  const ordered = [...movements].sort(
    (a, b) => a.occurredAt.localeCompare(b.occurredAt) || a.id.localeCompare(b.id),
  )

  for (const movement of ordered) {
    if (
      !movement.id.trim() ||
      !movement.idempotencyKey.trim() ||
      !movement.schoolId.trim() ||
      !movement.itemId.trim() ||
      !movement.storeId.trim()
    ) {
      issues.push({
        code: 'missing_identifier',
        message: 'A stock movement needs an ID, idempotency key, school, item and store.',
        movementId: movement.id,
      })
    }
    if (
      scope &&
      (movement.schoolId !== scope.schoolId ||
        movement.itemId !== scope.itemId ||
        movement.storeId !== scope.storeId)
    ) {
      issues.push({
        code: 'invalid_scope',
        message: 'A stock ledger may contain movements for only one school, item and store.',
        movementId: movement.id,
      })
    }
    if (!Number.isSafeInteger(movement.quantity) || movement.quantity <= 0) {
      issues.push({
        code: 'invalid_quantity',
        message: 'Stock quantity must be a positive whole base unit.',
        movementId: movement.id,
      })
    }
    if (!validTimestamp(movement.occurredAt)) {
      issues.push({
        code: 'invalid_timestamp',
        message: 'Movement time must be a valid ISO-8601 timestamp.',
        movementId: movement.id,
      })
    }
    if (ids.has(movement.id))
      issues.push({
        code: 'duplicate_movement',
        message: 'Movement IDs must be unique.',
        movementId: movement.id,
      })
    if (idempotencyKeys.has(movement.idempotencyKey))
      issues.push({
        code: 'duplicate_idempotency_key',
        message: 'A stock movement idempotency key can be used only once.',
        movementId: movement.id,
      })
    ids.add(movement.id)
    idempotencyKeys.add(movement.idempotencyKey)

    if (movement.kind === 'adjustment') {
      if (!movement.adjustmentDirection)
        issues.push({
          code: 'adjustment_direction_required',
          message: 'A stock adjustment must specify increase or decrease.',
          movementId: movement.id,
        })
      if (!movement.reason || movement.reason.trim().length < 5)
        issues.push({
          code: 'adjustment_reason_required',
          message: 'A stock adjustment needs a reason of at least five characters.',
          movementId: movement.id,
        })
    } else if (movement.adjustmentDirection !== undefined) {
      issues.push({
        code: 'unexpected_adjustment_direction',
        message: 'Only adjustment movements may specify an adjustment direction.',
        movementId: movement.id,
      })
    }

    if (!Number.isSafeInteger(movement.quantity) || movement.quantity <= 0) continue
    balance += movementDelta(movement)
    if (balance < 0)
      issues.push({
        code: 'insufficient_stock',
        message: 'This movement would make the store stock balance negative.',
        movementId: movement.id,
      })
    if (!Number.isSafeInteger(balance))
      issues.push({
        code: 'invalid_quantity',
        message: 'The resulting stock balance exceeds the supported whole-unit range.',
        movementId: movement.id,
      })
  }

  return issues
}

export function calculateStockBalance(
  movements: readonly StockMovement[],
  openingBalance = 0,
): number {
  if (!Number.isSafeInteger(openingBalance) || openingBalance < 0)
    throw new RangeError('Opening stock must be a non-negative whole base unit.')
  const scope = movements[0]
  if (
    scope &&
    movements.some(
      (movement) =>
        movement.schoolId !== scope.schoolId ||
        movement.itemId !== scope.itemId ||
        movement.storeId !== scope.storeId,
    )
  ) {
    throw new RangeError(
      'A stock ledger may contain movements for only one school, item and store.',
    )
  }
  const ordered = [...movements].sort(
    (a, b) => a.occurredAt.localeCompare(b.occurredAt) || a.id.localeCompare(b.id),
  )
  return ordered.reduce((balance, movement) => balance + movementDelta(movement), openingBalance)
}

export function canPostStockMovements(
  movements: readonly StockMovement[],
  openingBalance = 0,
): boolean {
  return validateStockMovements(movements, openingBalance).length === 0
}
