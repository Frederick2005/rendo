// prettier-ignore
import { describe, expect, it } from 'vitest'
// prettier-ignore
import {
  canAccessSupportPlan,
  canTransitionSupportPlan,
  validateSupportPlan,
  type SupportPlan,
} from '~/modules/individual-needs/support-plans'

// prettier-ignore
const plan = (overrides: Partial<SupportPlan> = {}): SupportPlan => ({
  id: 'plan-1',
  schoolId: 'school-1',
  learnerId: 'learner-1',
  ownerId: 'staff-1',
  title: 'Classroom learning support',
  supportNeeds: ['Needs written instructions for multi-step tasks.'],
  accommodations: ['Provide written task steps and check understanding.'],
  startDate: '2026-01-10',
  reviewDate: '2026-04-10',
  state: 'draft',
  accessLevel: 'support_team',
  ...overrides,
})

// prettier-ignore
describe('restricted individual support plans', () => {
  it('accepts a complete plan', () => {
    expect(validateSupportPlan(plan())).toEqual([])
  })

  it('requires learner ownership, title, needs and accommodations', () => {
    const issues = validateSupportPlan(plan({
      learnerId: '',
      title: ' ',
      supportNeeds: [],
      accommodations: [''],
    }))
    expect(issues.map((issue) => issue.code)).toContain('missing_identifier')
    expect(issues.map((issue) => issue.code)).toContain('empty_title')
    expect(issues.map((issue) => issue.code)).toContain('missing_support_need')
    expect(issues.map((issue) => issue.code)).toContain('missing_accommodation')
  })

  it('validates review and end dates', () => {
    expect(validateSupportPlan(plan({ reviewDate: '2026-01-01' })).map((issue) => issue.code)).toContain('invalid_date_range')
    expect(validateSupportPlan(plan({ endDate: '2026-03-01' })).map((issue) => issue.code)).toContain('review_after_end')
    expect(validateSupportPlan(plan({ startDate: 'not-a-date' })).map((issue) => issue.code)).toContain('invalid_date')
  })

  it('enforces the support plan lifecycle', () => {
    expect(canTransitionSupportPlan('draft', 'active')).toBe(true)
    expect(canTransitionSupportPlan('active', 'under_review')).toBe(true)
    expect(canTransitionSupportPlan('closed', 'active')).toBe(false)
  })

  it('enforces school boundaries and restricted access levels', () => {
    expect(canAccessSupportPlan('school-1', 'school-1', 'designated_lead', 'support_team')).toBe(true)
    expect(canAccessSupportPlan('school-1', 'school-1', 'assigned_staff', 'support_team')).toBe(false)
    expect(canAccessSupportPlan('school-2', 'school-1', 'designated_lead', 'assigned_staff')).toBe(false)
  })
})
