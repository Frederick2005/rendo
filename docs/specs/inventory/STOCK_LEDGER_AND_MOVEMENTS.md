# Inventory stock ledger and movement rules

**Status:** pure movement validation, deterministic balance calculation and unit tests implemented. Database persistence, procurement, transfers, authorization, audit UI and concurrency controls remain unimplemented.

## Stock model

Stock is tracked independently for each school + item + store. Each ledger operation must contain movements from exactly one such scope. Quantities are positive whole base units; the item catalogue will define the conversion between display units (for example cartons) and the integer base unit used by the ledger.

Movement kinds:
- Receipt: increases stock received from a supplier or opening count.
- Issue: decreases stock issued for use or consumption.
- Return: increases stock returned to the store.
- Transfer out / transfer in: paired movements between stores. Production posting must create both sides atomically under one transfer reference.
- Adjustment: increases or decreases stock after a documented count/reconciliation; a direction and reason are mandatory.

The pure rules are in `apps/web/src/modules/inventory/stock-ledger.ts`. The validator sorts by occurrence time, rejects duplicate movement IDs and idempotency keys, rejects mixed ledger scopes and prevents a movement sequence from producing negative stock.

## Production requirements

- Catalogue items, units/conversions, categories, stores, suppliers, purchase requests/orders and goods-received notes.
- Append-only stock movements; never edit or delete posted movements. Corrections use reversal/compensating movements with a reason and audit actor.
- Transfer workflow creates paired outbound/inbound movements atomically and prevents one-sided transfers.
- Lock the item/store balance or use a serializable/optimistic concurrency strategy when posting issues, receipts and transfers. The pure validator alone cannot prevent concurrent over-issue.
- Tenant-scoped foreign keys, unique idempotency constraints, capability checks and RLS for every operation.
- Reorder thresholds, stocktakes, damaged/expired/lost items, asset registers and purchase approval limits.
- Reports for on-hand, movement history, valuation policy, reorder needs and stocktake variances.
- Keep financial purchasing records separate from physical stock movements; a purchase invoice is not proof goods were received.

## Acceptance tests still required

- Concurrent issue attempts against the same stock balance.
- Atomic paired transfer and duplicate transfer retry.
- Cross-school item/store references and RLS.
- Unit conversion rounding and fractional display units mapped to integer base units.
- Reversal, stocktake variance and audit history.
- Supplier receiving, partial delivery and purchase-order matching.


## Purchase orders and goods receipts

A separate pure workflow foundation exists in `apps/web/src/modules/inventory/procurement.ts`. Purchase orders validate school/supplier/store scope, currency, positive quantities, integer minor-unit cost and unique lines. The order lifecycle distinguishes draft, submitted, approved, ordered, partially received, received and cancelled.

Goods receipts are distinct from supplier invoices. Receipts require an ordered/partially received purchase order, same-school scope, a valid timestamp, unique receipt/idempotency identifiers and valid order-line references. Partial deliveries are supported; cumulative received quantity cannot exceed ordered quantity.

Production still needs persistent PO/receipt records, approval limits, supplier catalogue, transactional locking against concurrent receipts, atomic stock-ledger posting and reconciliation to supplier invoices. A purchase invoice is not proof that goods physically arrived.
