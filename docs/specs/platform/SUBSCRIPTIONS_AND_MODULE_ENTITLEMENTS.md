# School subscriptions and module entitlements

**Status:** pure subscription-period and module-entitlement evaluation implemented with unit tests. Persistent subscription management, billing integration, support tooling and authorization wiring remain unimplemented.

## Rules

- A subscription is school-scoped and references a plan key and lifecycle state.
- Trial access is allowed only through the configured trial expiry.
- Active subscriptions are checked against the current billing period when one is configured.
- Past-due subscriptions receive access only during an explicit grace period.
- Suspended and cancelled subscriptions do not grant module access.
- Each module has one entitlement per subscription, with enabled state and effective dates.
- Subscription entitlement checks are not a substitute for user permissions: module access must be combined with authenticated school membership and capability authorization.

## Production requirements

- Add plans, prices, subscription history, invoices, provider references, renewal events, grace policy and cancellation/reactivation flows.
- Keep payment processing with the chosen licensed provider; do not treat a browser redirect as proof of payment.
- Persist entitlement changes and audit actor/reason/effective date. Avoid retroactively changing historical access evidence.
- Centralize module gating on the server. Hiding a navigation item does not protect server operations or data.
- Define how schools can export data and access read-only records after suspension/cancellation.
- Add platform support access with explicit school consent, limited duration, scoped capabilities and visible audit.
- Add usage metering and billing only with documented data definitions and tenant-safe aggregation.

Tests still required: webhook idempotency, plan changes mid-cycle, grace-period boundaries, cancellation/reactivation, data export after suspension, permission layering and cross-tenant isolation.
