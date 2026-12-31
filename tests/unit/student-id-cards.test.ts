import { describe, expect, it } from 'vitest'
import {
  canIssueStudentCard,
  cardReissueRequiresReason,
  standardStudentCardTemplate,
  validateStudentCardTemplate,
} from '~/modules/students/student-id-cards'

// prettier-ignore
describe('student ID card templates', () => {
  it('provides a valid standard CR80 landscape template', () => {
    expect(validateStudentCardTemplate(standardStudentCardTemplate)).toEqual([])
    expect(standardStudentCardTemplate.widthMm).toBe(85.6)
    expect(standardStudentCardTemplate.heightMm).toBe(54)
  })
  it('requires school name and generated student number to be visible', () => {
    const template = { ...standardStudentCardTemplate, elements: standardStudentCardTemplate.elements.filter((element) => element.field !== 'studentNumber' && element.field !== 'schoolName') }
    expect(validateStudentCardTemplate(template).map((issue) => issue.code)).toEqual(['missing_student_number', 'missing_school_name'])
  })
  it('rejects elements outside card bounds and duplicate placements', () => {
    const [first] = standardStudentCardTemplate.elements
    if (!first) throw new Error('the standard template has no elements')
    const template = { ...standardStudentCardTemplate, elements: [...standardStudentCardTemplate.elements, { ...first, x: 98, width: 10 }, { ...first, x: 2 }] }
    const codes = validateStudentCardTemplate(template).map((issue) => issue.code)
    expect(codes).toContain('invalid_size')
    expect(codes).toContain('duplicate_field_side')
  })
  it('rejects invalid colours and unsupported dimensions', () => {
    const issues = validateStudentCardTemplate({ ...standardStudentCardTemplate, widthMm: 20, backgroundColor: 'blue' })
    expect(issues.map((issue) => issue.code)).toContain('invalid_dimensions')
    expect(issues.map((issue) => issue.code)).toContain('invalid_color')
  })
})
// prettier-ignore
describe('student ID card issuance policy', () => {
  it('issues only for enrolled learners using an active template', () => {
    expect(canIssueStudentCard({ studentStatus: 'enrolled', templateStatus: 'active' })).toBe(true)
    expect(canIssueStudentCard({ studentStatus: 'admitted', templateStatus: 'active' })).toBe(false)
    expect(canIssueStudentCard({ studentStatus: 'enrolled', templateStatus: 'draft' })).toBe(false)
  })
  it('requires a meaningful reason for reprints', () => {
    expect(cardReissueRequiresReason('')).toBe(false)
    expect(cardReissueRequiresReason('lost card')).toBe(true)
    expect(cardReissueRequiresReason('lost')).toBe(false)
  })
})
