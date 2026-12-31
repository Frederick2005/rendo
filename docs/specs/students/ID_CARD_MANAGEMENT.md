# Student ID card management

**Status:** TypeScript template validation is implemented. Database persistence and UI are being built; no production issuance is available until server authorization, storage, QR verification and print rendering are connected.

## Purpose
Give every school a configurable identity-card workflow inside Student Information. Staff cards may reuse the engine later but must use separate staff identity records and permissions.

## School workflow
1. Configure school identity: official name, logo, address, telephone, email and website.
2. Create templates from standard CR80 PVC (85.6 × 54 mm) or supported portrait sizes.
3. Design front and back independently. Place, resize, show/hide approved fields and configure colours, typography and border.
4. Preview with a selected student and exact print dimensions.
5. Select an individual learner, class/stream, academic year or filtered group; preview every card before issuing.
6. Issue single or batch cards. Store immutable issue snapshots and template versions.
7. Print single cards or A4 print sheets with multiple CR80 cards, crop marks and duplex alignment.
8. Reprint lost/damaged cards with a required reason. Reprint never changes student number; optionally revoke and replace the old issue.
9. Revoke cards when lost, invalidated or no longer eligible. Preserve issue history.
10. Verify using a random revocable QR token. QR payload must not contain personal data or predictable database IDs.

## Allowed template fields
School name/logo/address/contact; student photo/name/generated student number/optional admission number/class/stream/academic year/optional expiry; opaque QR token. Date of birth and guardian contact are disabled by default and require an explicit policy warning.

## Printing
- Default CR80 landscape 85.6 × 54 mm; physical dimensions are authoritative.
- PDF should retain vector text/graphics and embedded images.
- Print at 100% actual size. Provide a test-print measurement guide.
- A4 sheets support margins, spacing, crop marks and duplex alignment.
- Reprint uses original issue snapshot unless an authorised replacement is explicitly created.

## Security
- Tenant scope and capability checks for read/design/issue/reprint/revoke/export.
- Generate QR token with a cryptographically secure random generator; store only its hash.
- No public student search endpoint. Rate-limit verification and return only minimum school-approved validity details.
- Photos live in private school-scoped object storage with short-lived signed URLs.
- Audit template publication, issue, batch issue, reprint, revoke and export.
- Only enrolled learners are eligible by default; admissions cards require a separate policy.

## Data model
- student_card_templates: school-owned versioned templates and draft/active/archived state.
- student_card_issues: issue snapshot, template version, random token hash, issue/revoke/replacement timestamps.
- student_card_events: append-only issue/reprint/revoke/export history.
- Issuance commands require idempotency keys.

## Capabilities
students.cards.read, students.cards.design, students.cards.issue, students.cards.reprint, students.cards.revoke, students.cards.export.

## Acceptance criteria
- School designs both sides without changing student identity.
- Generated student number and school name remain visible.
- Elements cannot escape card bounds; unsupported fields and executable markup are rejected.
- Preview and print preserve exact dimensions.
- Batch issue reports row-level errors and never silently skips learners.
- Reprint does not change student number and requires a reason.
- Revoked QR tokens never become valid again.
- Cross-school templates, issues, photos and verification data remain inaccessible.
- QR payload exposes no personal data.
- Tests cover CR80, portrait, A4, duplex alignment and missing photos.

## Implementation boundary
The pure TypeScript template validator and issuance eligibility rules are implemented. UI, server actions, PDF generation, uploads and QR verification remain incomplete until connected and tested.
