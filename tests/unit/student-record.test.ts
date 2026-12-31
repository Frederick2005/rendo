import { describe, expect, it } from 'vitest'
import {
  canTransitionStudentStatus,
  validateStudentRecord,
  type GuardianLinkInput,
  type StudentRecordInput,
} from '~/modules/students/record'

const base: StudentRecordInput = {
  admissionNumber: 'REN/2027/001',
  firstName: 'Amina',
  lastName: 'Nambasa',
  sex: 'female',
  status: 'enrolled',
  dateOfBirth: '2012-05-14',
  admissionDate: '2027-02-01',
}

describe('student record domain', () => {
  it('accepts a valid learner record and guardian relationship', () => {
    const guardians: GuardianLinkInput[] = [
      {
        guardianId: 'guardian-1',
        relationship: 'Mother',
        isPrimaryContact: true,
        canReceiveAcademicUpdates: true,
        canReceiveFinanceUpdates: true,
      },
    ]
    expect(validateStudentRecord(base, guardians, '2027-02-01')).toEqual([])
  })

  it('allows the database-generated student ID to be used without an admission number', () => {
    expect(
      validateStudentRecord({ ...base, admissionNumber: undefined }, [], '2027-02-01'),
    ).toEqual([])
  })

  it('validates an admission number when a school supplies one', () => {
    const issues = validateStudentRecord(
      { ...base, admissionNumber: 'bad value!' },
      [],
      '2027-02-01',
    )
    expect(issues.map((issue) => issue.code)).toContain('invalid_admission_number')
  })

  it('rejects impossible calendar dates instead of normalising them', () => {
    const issues = validateStudentRecord({ ...base, dateOfBirth: '2012-02-30' }, [], '2027-02-01')
    expect(issues.map((issue) => issue.code)).toContain('invalid_date')
  })

  it('rejects future birth dates and impossible date ordering', () => {
    const issues = validateStudentRecord(
      {
        ...base,
        dateOfBirth: '2030-01-01',
        admissionDate: '2029-01-01',
        leavingDate: '2028-01-01',
      },
      [],
      '2027-01-01',
    )
    expect(issues.map((issue) => issue.code)).toEqual([
      'birth_date_in_future',
      'admission_before_birth',
      'leaving_before_admission',
    ])
  })

  it('requires admission and leaving dates for the corresponding lifecycle states', () => {
    const issues = validateStudentRecord(
      {
        ...base,
        status: 'withdrawn',
        admissionDate: undefined,
        leavingDate: undefined,
      },
      [],
      '2027-02-01',
    )
    expect(issues.map((issue) => issue.code)).toEqual(['leaving_date_required'])
  })

  it('prevents duplicate guardian links and multiple primary contacts', () => {
    const guardian: GuardianLinkInput = {
      guardianId: 'guardian-1',
      relationship: 'Father',
      isPrimaryContact: true,
      canReceiveAcademicUpdates: true,
      canReceiveFinanceUpdates: false,
    }
    const issues = validateStudentRecord(
      base,
      [guardian, { ...guardian, relationship: 'Uncle' }],
      '2027-02-01',
    )
    expect(issues.map((issue) => issue.code)).toEqual([
      'duplicate_guardian',
      'multiple_primary_guardians',
    ])
  })

  it('enforces explicit student lifecycle transitions', () => {
    expect(canTransitionStudentStatus('applicant', 'admitted')).toBe(true)
    expect(canTransitionStudentStatus('admitted', 'enrolled')).toBe(true)
    expect(canTransitionStudentStatus('enrolled', 'graduated')).toBe(true)
    expect(canTransitionStudentStatus('graduated', 'enrolled')).toBe(false)
    expect(canTransitionStudentStatus('archived', 'enrolled')).toBe(false)
  })
})
