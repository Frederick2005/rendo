// prettier-ignore
import { describe, expect, it } from 'vitest'
// prettier-ignore
import {
  canTransitionAssignment,
  isSubmissionLate,
  validateAssignment,
  validateGrading,
  validateSubmission,
  type Assignment,
  type AssignmentSubmission,
} from '~/modules/learning/assignments'

// prettier-ignore
const assignment = (overrides: Partial<Assignment> = {}): Assignment => ({
  id: 'assignment-1',
  schoolId: 'school-1',
  academicYearId: 'year-1',
  classId: 'class-1',
  subjectId: 'subject-1',
  teacherId: 'teacher-1',
  title: 'Algebra practice',
  instructions: 'Complete questions 1–10.',
  publishedAt: '2026-12-01T08:00:00.000Z',
  dueAt: '2026-12-03T08:00:00.000Z',
  maxScore: 20,
  allowLateSubmission: false,
  maxAttempts: 2,
  state: 'published',
  ...overrides,
})

// prettier-ignore
const submission = (overrides: Partial<AssignmentSubmission> = {}): AssignmentSubmission => ({
  id: 'submission-1',
  assignmentId: 'assignment-1',
  schoolId: 'school-1',
  learnerId: 'learner-1',
  attempt: 1,
  submittedAt: '2026-12-02T08:00:00.000Z',
  state: 'submitted',
  attachmentIds: ['file-1'],
  ...overrides,
})

// prettier-ignore
describe('learning assignments', () => {
  it('validates assignment configuration and publication time', () => {
    expect(validateAssignment(assignment())).toEqual([])
    const issues = validateAssignment(assignment({ title: ' ', maxAttempts: 0, dueAt: '2026-11-30T08:00:00.000Z' }))
    expect(issues.map((issue) => issue.code)).toContain('empty_title')
    expect(issues.map((issue) => issue.code)).toContain('invalid_attempt_limit')
    expect(issues.map((issue) => issue.code)).toContain('invalid_due_date')
  })

  it('requires publication timestamp for a published assignment', () => {
    expect(validateAssignment(assignment({ publishedAt: undefined })).map((issue) => issue.code)).toContain('invalid_timestamp')
  })

  it('enforces assignment lifecycle transitions', () => {
    expect(canTransitionAssignment('draft', 'published')).toBe(true)
    expect(canTransitionAssignment('published', 'closed')).toBe(true)
    expect(canTransitionAssignment('archived', 'published')).toBe(false)
  })

  it('accepts a valid first submission', () => {
    expect(validateSubmission(assignment(), submission(), [])).toEqual([])
  })

  it('rejects submissions after an assignment has been closed', () => {
    expect(validateSubmission(assignment({ state: 'closed' }), submission(), []).map((issue) => issue.code)).toContain('assignment_not_open')
  })

  it('rejects submissions from another school or for another assignment', () => {
    const issues = validateSubmission(assignment(), submission({ schoolId: 'school-2', assignmentId: 'assignment-2' }), [])
    expect(issues.map((issue) => issue.code)).toContain('cross_school_submission')
    expect(issues.map((issue) => issue.code)).toContain('wrong_assignment')
  })

  it('rejects late work unless the teacher allows it', () => {
    const late = submission({ submittedAt: '2026-12-04T08:00:00.000Z' })
    expect(validateSubmission(assignment(), late, []).map((issue) => issue.code)).toContain('late_submission')
    expect(validateSubmission(assignment({ allowLateSubmission: true }), late, [])).toEqual([])
    expect(isSubmissionLate(assignment(), late.submittedAt)).toBe(true)
  })

  it('enforces sequential attempts and the maximum attempt count', () => {
    const first = submission()
    const second = submission({ id: 'submission-2', attempt: 2 })
    expect(validateSubmission(assignment(), second, [first])).toEqual([])
    const third = submission({ id: 'submission-3', attempt: 3 })
    expect(validateSubmission(assignment(), third, [first, second]).map((issue) => issue.code)).toContain('attempt_limit_reached')
  })

  it('rejects duplicate submission IDs and attempt numbers', () => {
    const first = submission()
    const duplicate = submission({ id: 'submission-1' })
    expect(validateSubmission(assignment(), duplicate, [first]).map((issue) => issue.code)).toContain('duplicate_submission')
  })

  it('validates grades and requires teacher feedback', () => {
    expect(validateGrading(assignment(), 17, 'Good reasoning.')).toEqual([])
    const issues = validateGrading(assignment(), 21, ' ')
    expect(issues.map((issue) => issue.code)).toContain('invalid_score')
    expect(issues.map((issue) => issue.code)).toContain('empty_feedback')
  })

  it('does not allow grading when no maximum score is configured', () => {
    expect(validateGrading(assignment({ maxScore: undefined }), 10, 'Reviewed.').map((issue) => issue.code)).toContain('invalid_score')
  })
})
