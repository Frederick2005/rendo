# Integrations, imports, payments and AI

External providers sit behind typed adapters with timeouts, retries, observability and explicit failure behaviour. Keep vendor SDKs out of domain logic. Maintain a register of provider, purpose, data shared, region, retention, credentials, cost and exit plan.

## Payments
Select a licensed provider after commercial/regulatory review. Where supported, each school connects its own merchant account and provider settles directly to that school. Mathyra does not pool/hold funds. Use hosted checkout/tokenization; never store card credentials. Verify signed callbacks and server-side transaction status; idempotency and unique references are mandatory. Reconcile provider transactions/settlements. Mathyra subscription billing is separate.

## Education integrations
Plan import/export for possible Uganda Ministry/EMIS and UNEB workflows, but do not claim official APIs or approval until verified. Obtain current formats, API specs, credentials, vendor approval, test environment, validation rules and error guidance. Begin with CSV/XLSX templates, mapping, preview, row errors, duplicate detection, human confirmation and audit summary.

## Messaging
Email/SMS/WhatsApp adapters. Respect consent, school policies and quiet hours. Track delivery without unnecessary message content. Show costs; usage may be separately billed.

## AI document extraction
AI/OCR extracts photographs/scans into structured drafts only:
1. Authorized upload; validate size/type and malware risk.
2. Private tenant-owned storage.
3. OCR/AI extraction with confidence and source references.
4. Human review/correction.
5. Normal application validation and approval.
6. Audited write.
7. Retention/deletion per policy.

Never let AI autonomously modify official learner, academic or financial records. Minimize personal data sent to providers; review retention, model-training, location and contract terms. Provide manual fallback. Apply quotas and per-school usage limits; process asynchronously; retry transient failures safely.
