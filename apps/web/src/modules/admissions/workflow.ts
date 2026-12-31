// prettier-ignore
export type AdmissionStatus = 'draft' | 'submitted' | 'under_review' | 'waitlisted' | 'offered' | 'accepted' | 'declined' | 'rejected' | 'withdrawn' | 'enrolled'
// prettier-ignore
export type AdmissionApplicant = Readonly<{ applicantId: string; schoolId: string; applicationNumber: string; firstName: string; lastName: string; dateOfBirth: string; requestedEntry: string; status: AdmissionStatus; offerExpiresOn?: string; decisionReason?: string }>
// prettier-ignore
export type AdmissionDecision = Readonly<{ next: AdmissionStatus; reason?: string; offerExpiresOn?: string }>
// prettier-ignore
export type AdmissionIssueCode = 'missing_identity' | 'invalid_date_of_birth' | 'invalid_application_number' | 'reason_required' | 'offer_expiry_required' | 'offer_expiry_invalid' | 'offer_expired' | 'invalid_transition'
// prettier-ignore
export type AdmissionIssue = Readonly<{ code: AdmissionIssueCode; message: string }>

// prettier-ignore
const allowed: Readonly<Record<AdmissionStatus, readonly AdmissionStatus[]>> = {
  draft: ['submitted', 'withdrawn'], submitted: ['under_review', 'withdrawn'],
  under_review: ['waitlisted', 'offered', 'rejected', 'withdrawn'],
  waitlisted: ['under_review', 'offered', 'rejected', 'withdrawn'],
  offered: ['accepted', 'declined', 'withdrawn'],
  accepted: ['enrolled', 'withdrawn'], declined: [], rejected: [], withdrawn: [], enrolled: [],
}
// prettier-ignore
function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(value + 'T00:00:00Z')
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}
// prettier-ignore
export function validateAdmissionApplicant(input: Pick<AdmissionApplicant, 'applicationNumber' | 'firstName' | 'lastName' | 'dateOfBirth' | 'requestedEntry'>): AdmissionIssue[] {
  const issues: AdmissionIssue[] = []
  if (!input.firstName.trim() || !input.lastName.trim() || !input.requestedEntry.trim()) issues.push({ code: 'missing_identity', message: 'Applicant names and requested entry level are required.' })
  if (!/^[A-Z0-9][A-Z0-9/_-]{2,29}$/.test(input.applicationNumber)) issues.push({ code: 'invalid_application_number', message: 'Application number must be 3–30 uppercase letters, numbers or /_- characters.' })
  if (!validDate(input.dateOfBirth)) issues.push({ code: 'invalid_date_of_birth', message: 'Enter a real date of birth in YYYY-MM-DD format.' })
  return issues
}
// prettier-ignore
export function canTransitionAdmission(current: AdmissionStatus, next: AdmissionStatus): boolean {
  return allowed[current].includes(next)
}
// prettier-ignore
export function validateAdmissionDecision(current: AdmissionStatus, decision: AdmissionDecision, today: string, existingOfferExpiresOn?: string): AdmissionIssue[] {
  const issues: AdmissionIssue[] = []
  if (!canTransitionAdmission(current, decision.next)) issues.push({ code: 'invalid_transition', message: 'This admission decision is not allowed from the current application state.' })
  if (['waitlisted', 'rejected', 'declined', 'withdrawn'].includes(decision.next) && (!decision.reason || decision.reason.trim().length < 5)) issues.push({ code: 'reason_required', message: 'Provide a reason of at least five characters for this decision.' })
  if (current === 'offered' && decision.next === 'accepted' && (!existingOfferExpiresOn || !validDate(existingOfferExpiresOn) || !validDate(today) || existingOfferExpiresOn < today)) issues.push({ code: 'offer_expired', message: 'This offer has expired and cannot be accepted.' })
  if (decision.next === 'offered') {
    if (!decision.offerExpiresOn) issues.push({ code: 'offer_expiry_required', message: 'An offer must have an expiry date.' })
    else if (!validDate(decision.offerExpiresOn) || !validDate(today) || decision.offerExpiresOn < today) issues.push({ code: 'offer_expiry_invalid', message: 'Offer expiry must be a real date that is today or later.' })
  }
  return issues
}
// prettier-ignore
export function canConvertAdmissionToStudent(status: AdmissionStatus): boolean {
  return status === 'accepted'
}
