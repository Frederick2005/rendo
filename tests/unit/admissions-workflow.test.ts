// prettier-ignore
import { describe, expect, it } from 'vitest'
// prettier-ignore
import { canConvertAdmissionToStudent, canTransitionAdmission, validateAdmissionApplicant, validateAdmissionDecision } from '~/modules/admissions/workflow'

describe('admissions lifecycle', () => {
  it('validates applicant identity and real birth dates', () => {
    expect(
      validateAdmissionApplicant({
        applicationNumber: 'APP-2027-001',
        firstName: 'Amina',
        lastName: 'Nambasa',
        dateOfBirth: '2012-02-29',
        requestedEntry: 'Senior 1',
      }),
    ).toEqual([])
    expect(
      validateAdmissionApplicant({
        applicationNumber: 'bad space',
        firstName: '',
        lastName: 'X',
        dateOfBirth: '2012-02-30',
        requestedEntry: '',
      }).map((x) => x.code),
    ).toContain('invalid_date_of_birth')
  })
  it('supports review, waitlist, offer and acceptance progression', () => {
    expect(canTransitionAdmission('submitted', 'under_review')).toBe(true)
    expect(canTransitionAdmission('under_review', 'waitlisted')).toBe(true)
    expect(canTransitionAdmission('under_review', 'offered')).toBe(true)
    expect(canTransitionAdmission('offered', 'accepted')).toBe(true)
    expect(canConvertAdmissionToStudent('accepted')).toBe(true)
    expect(canConvertAdmissionToStudent('offered')).toBe(false)
  })
  it('requires offer expiry and decision reasons', () => {
    expect(
      validateAdmissionDecision('under_review', { next: 'offered' }, '2027-01-01').map(
        (x) => x.code,
      ),
    ).toContain('offer_expiry_required')
    expect(
      validateAdmissionDecision('under_review', { next: 'rejected' }, '2027-01-01').map(
        (x) => x.code,
      ),
    ).toContain('reason_required')
    expect(
      validateAdmissionDecision(
        'under_review',
        { next: 'offered', offerExpiresOn: '2026-12-31' },
        '2027-01-01',
      ).map((x) => x.code),
    ).toContain('offer_expiry_invalid')
  })
  it('rejects acceptance of an expired offer', () => {
    expect(
      validateAdmissionDecision('offered', { next: 'accepted' }, '2027-02-01', '2027-01-31').map(
        (x) => x.code,
      ),
    ).toContain('offer_expired')
    expect(
      validateAdmissionDecision('offered', { next: 'accepted' }, '2027-01-30', '2027-01-31'),
    ).toEqual([])
  })
  it('does not permit reopening terminal outcomes', () => {
    expect(canTransitionAdmission('rejected', 'under_review')).toBe(false)
    expect(canTransitionAdmission('declined', 'accepted')).toBe(false)
  })
})
