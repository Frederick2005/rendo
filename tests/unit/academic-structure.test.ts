import { describe, expect, it } from 'vitest'
import {
  canTransitionEnrolmentStatus,
  validateAcademicTerm,
  validateAcademicYear,
  validateClassDefinition,
  validateStudentEnrolment,
} from '~/modules/academics/structure'

// prettier-ignore
describe('academic year and term rules', () => {
  it('accepts a valid academic year and rejects impossible dates', () => {
    expect(validateAcademicYear({ name: '2027', startDate: '2027-01-01', endDate: '2027-12-31', status: 'draft' })).toEqual([])
    expect(validateAcademicYear({ name: '2027', startDate: '2027-02-30', endDate: '2027-12-31', status: 'draft' }).map((issue) => issue.code)).toContain('invalid_date')
  })
  it('requires terms to fit inside their academic year', () => {
    const base = { name: 'Term 1', termNumber: 1, startDate: '2027-01-01', endDate: '2027-04-30', academicYearStart: '2027-01-01', academicYearEnd: '2027-12-31' }
    expect(validateAcademicTerm(base)).toEqual([])
    expect(validateAcademicTerm({ ...base, startDate: '2026-12-01' }).map((issue) => issue.code)).toContain('outside_academic_year')
    expect(validateAcademicTerm({ ...base, termNumber: 5 }).map((issue) => issue.code)).toContain('term_number_invalid')
  })
})
// prettier-ignore
describe('class and enrolment rules', () => {
  it('validates class codes and capacities', () => {
    expect(validateClassDefinition({ name: 'Senior 4 North', code: 'S4-N', capacity: 45 })).toEqual([])
    expect(validateClassDefinition({ name: 'S4', code: 'bad code', capacity: 0 }).map((issue) => issue.code)).toEqual(['invalid_class_code', 'invalid_capacity'])
  })
  it('keeps enrolment within the academic year and requires a withdrawal reason', () => {
    const base = { startDate: '2027-02-01', academicYearStart: '2027-01-01', academicYearEnd: '2027-12-31', status: 'active' as const }
    expect(validateStudentEnrolment(base)).toEqual([])
    expect(validateStudentEnrolment({ ...base, status: 'withdrawn', endDate: '2027-10-01' }).map((issue) => issue.code)).toContain('status_reason_required')
    expect(validateStudentEnrolment({ ...base, startDate: '2028-01-01' }).map((issue) => issue.code)).toContain('enrolment_outside_year')
  })
  it('enforces enrolment status transitions', () => {
    expect(canTransitionEnrolmentStatus('pending', 'active')).toBe(true)
    expect(canTransitionEnrolmentStatus('active', 'completed')).toBe(true)
    expect(canTransitionEnrolmentStatus('completed', 'active')).toBe(false)
  })
})
