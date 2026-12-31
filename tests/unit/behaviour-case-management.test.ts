// prettier-ignore
import { describe, expect, it } from 'vitest'
// prettier-ignore
import {
  canAccessBehaviourCase,
  canTransitionBehaviourCase,
  validateBehaviourCase,
  validateBehaviourTransition,
  type BehaviourCase,
} from '~/modules/behaviour/case-management'

// prettier-ignore
const caseRecord = (overrides: Partial<BehaviourCase> = {}): BehaviourCase => ({
  id: 'case-1',
  schoolId: 'school-1',
  learnerId: 'learner-1',
  recordedBy: 'staff-1',
  occurredAt: '2026-12-02T09:00:00.000Z',
  categoryId: 'category-1',
  summary: 'Repeated disruption during class.',
  severity: 'moderate',
  state: 'recorded',
  accessLevel: 'pastoral_team',
  ...overrides,
})

// prettier-ignore
describe('restricted behaviour case management', () => {
  it('validates case identity, occurrence date and summary', () => {
    expect(validateBehaviourCase(caseRecord())).toEqual([])
    const issues = validateBehaviourCase(caseRecord({ summary: ' ', occurredAt: 'yesterday', learnerId: '' }))
    expect(issues.map((issue) => issue.code)).toContain('missing_identifier')
    expect(issues.map((issue) => issue.code)).toContain('invalid_timestamp')
    expect(issues.map((issue) => issue.code)).toContain('empty_summary')
  })

  it('requires critical cases to use an elevated access level', () => {
    expect(validateBehaviourCase(caseRecord({ severity: 'critical' })).map((issue) => issue.code)).toContain('access_escalation_required')
    expect(validateBehaviourCase(caseRecord({ severity: 'critical', accessLevel: 'designated_safeguarding' }))).toEqual([])
  })

  it('requires assignment before a case moves beyond recorded', () => {
    expect(validateBehaviourCase(caseRecord({ state: 'under_review' })).map((issue) => issue.code)).toContain('assignment_required')
    expect(validateBehaviourCase(caseRecord({ state: 'under_review', assignedTo: 'staff-2' }))).toEqual([])
  })

  it('enforces case lifecycle transitions', () => {
    expect(canTransitionBehaviourCase('recorded', 'under_review')).toBe(true)
    expect(canTransitionBehaviourCase('closed', 'under_review')).toBe(false)
    expect(validateBehaviourTransition({ from: 'resolved', to: 'closed' }).map((issue) => issue.code)).toContain('resolution_reason_required')
    expect(validateBehaviourTransition({ from: 'resolved', to: 'closed', reason: 'Reviewed and completed.' })).toEqual([])
  })

  it('requires an owner for active workflow states', () => {
    expect(validateBehaviourTransition({ from: 'recorded', to: 'under_review' }).map((issue) => issue.code)).toContain('assignment_required')
    expect(validateBehaviourTransition({ from: 'recorded', to: 'under_review', assignedTo: 'staff-2' })).toEqual([])
  })

  it('enforces school boundary and minimum case access level', () => {
    expect(canAccessBehaviourCase('school-1', 'school-1', 'senior_leadership', 'pastoral_team')).toBe(true)
    expect(canAccessBehaviourCase('school-1', 'school-1', 'pastoral_team', 'senior_leadership')).toBe(false)
    expect(canAccessBehaviourCase('school-2', 'school-1', 'designated_safeguarding', 'pastoral_team')).toBe(false)
  })
})
