# Admissions and applicant lifecycle

**Current code:** pure applicant validation, transition rules, offer-expiry checks and acceptance gate in `apps/web/src/modules/admissions/workflow.ts`; persistence and UI are not yet implemented.

## Lifecycle
Draft → Submitted → Under review → (Waitlisted | Offered | Rejected). Waitlisted may return to review or receive an offer. Offered → Accepted | Declined. Accepted → Enrolled after a registrar transaction creates the student record and first academic enrolment. Applicants may withdraw before terminal decisions. Rejected, declined and withdrawn records are terminal; reopening is a privileged, audited action, not an ordinary transition.

## Functional scope
- Configurable application cycles, entry levels, application forms, required documents and application fee policy.
- Public application intake with spam/rate controls, draft save and safe document upload. Applicant/guardian contacts, consent and duplicate detection.
- Application number allocated by database, unique per school/cycle; never trust a client-provided number.
- Review checklist, reviewer assignment, comments, interview/assessment scheduling, waitlist ordering, offer validity, acceptance/decline, rejection reasons and notification delivery/outbox.
- Acceptance conversion is transactional and idempotent: one accepted applicant produces at most one student; preserve applicant source/application reference. Student number comes from the existing database allocator.
- Bulk import with row-level validation and duplicate resolution; no silent overwrite.

## Security and permissions
admissions.application.create, admissions.application.read, admissions.application.review, admissions.application.decide, admissions.offer.manage, admissions.convert, admissions.settings.manage. Public forms must not expose student records or internal notes. Documents are private and served through short-lived authorized URLs. Every decision is audited.

## Acceptance
- Invalid or expired offers cannot be accepted.
- Required documents and configured review checks gate decisions where enabled.
- Concurrent conversion requests cannot create duplicate student records.
- Every transition has actor, timestamp and optional reason; immutable history is preserved.
- School tenancy is derived from trusted server context, never request body.
