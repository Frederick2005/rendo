import { describe, expect, it } from 'vitest'
import {
  canSubmitAssessment,
  canTransitionAssessment,
  summarizeMarkEntries,
  validateMarkEntries,
  type AssessmentDefinition,
  type MarkEntry,
} from '~/modules/assessments/marks-entry'

const definition: AssessmentDefinition = {
  maxScore: 100,
  allowDecimalMarks: false,
  moderationRequired: true,
}

describe('assessment marks entry', () => {
  it('rejects an empty assessment roster', () => {
    expect(validateMarkEntries(definition, [], [])).toContainEqual({
      code: 'empty_roster',
      message: 'An assessment must have at least one learner before submission.',
    })
    expect(canSubmitAssessment(definition, [], [])).toBe(false)
  })

  it('accepts a complete roster with scored, absent and exempt states', () => {
    const entries: MarkEntry[] = [
      { studentId: 'student-1', status: 'scored', score: 85 },
      { studentId: 'student-2', status: 'absent' },
      { studentId: 'student-3', status: 'exempt' },
    ]

    expect(
      validateMarkEntries(definition, ['student-1', 'student-2', 'student-3'], entries),
    ).toEqual([])
    expect(canSubmitAssessment(definition, ['student-1', 'student-2', 'student-3'], entries)).toBe(
      true,
    )
  })

  it('does not treat a missing mark as zero or allow submission', () => {
    const entries: MarkEntry[] = [
      { studentId: 'student-1', status: 'scored', score: 0 },
      { studentId: 'student-2', status: 'missing' },
    ]

    expect(validateMarkEntries(definition, ['student-1', 'student-2'], entries)).toContainEqual({
      code: 'missing_mark',
      message: 'A mark is still missing. Record a score, absence or exemption before submission.',
      studentId: 'student-2',
    })
    expect(canSubmitAssessment(definition, ['student-1', 'student-2'], entries)).toBe(false)
  })

  it('rejects marks outside the configured range', () => {
    const entries: MarkEntry[] = [{ studentId: 'student-1', status: 'scored', score: 101 }]

    expect(
      validateMarkEntries(definition, ['student-1'], entries).map((issue) => issue.code),
    ).toContain('score_out_of_range')
  })

  it('accepts decimal marks when the assessment allows them', () => {
    const entries: MarkEntry[] = [{ studentId: 'student-1', status: 'scored', score: 72.5 }]
    const decimalDefinition = { ...definition, allowDecimalMarks: true }

    expect(validateMarkEntries(decimalDefinition, ['student-1'], entries)).toEqual([])
    expect(canSubmitAssessment(decimalDefinition, ['student-1'], entries)).toBe(true)
  })

  it('rejects decimal marks when the assessment does not allow them', () => {
    const entries: MarkEntry[] = [{ studentId: 'student-1', status: 'scored', score: 72.5 }]

    expect(
      validateMarkEntries(definition, ['student-1'], entries).map((issue) => issue.code),
    ).toContain('decimal_not_allowed')
  })

  it('detects duplicate, unknown and omitted learners', () => {
    const entries: MarkEntry[] = [
      { studentId: 'student-1', status: 'scored', score: 72 },
      { studentId: 'student-1', status: 'scored', score: 75 },
      { studentId: 'outside-roster', status: 'scored', score: 40 },
    ]

    const codes = validateMarkEntries(definition, ['student-1', 'student-2'], entries).map(
      (issue) => issue.code,
    )

    expect(codes).toContain('duplicate_entry')
    expect(codes).toContain('unknown_student')
    expect(codes).toContain('missing_student')
  })

  it('calculates averages from numeric marks only', () => {
    const entries: MarkEntry[] = [
      { studentId: 'student-1', status: 'scored', score: 80 },
      { studentId: 'student-2', status: 'scored', score: 60 },
      { studentId: 'student-3', status: 'absent' },
      { studentId: 'student-4', status: 'exempt' },
      { studentId: 'student-5', status: 'missing' },
    ]

    expect(summarizeMarkEntries(definition, entries)).toEqual({
      scored: 2,
      absent: 1,
      exempt: 1,
      missing: 1,
      averageScore: 70,
      averagePercentage: 70,
    })
  })

  it('requires moderation before approval when configured', () => {
    expect(canTransitionAssessment('draft', 'submitted', true)).toBe(true)
    expect(canTransitionAssessment('submitted', 'moderation', true)).toBe(true)
    expect(canTransitionAssessment('submitted', 'approved', true)).toBe(false)
    expect(canTransitionAssessment('moderation', 'approved', true)).toBe(true)
  })

  it('skips moderation only when the assessment workflow allows it', () => {
    expect(canTransitionAssessment('submitted', 'approved', false)).toBe(true)
  })

  it('does not allow ordinary changes after publication', () => {
    expect(canTransitionAssessment('published', 'draft', true)).toBe(false)
    expect(canTransitionAssessment('published', 'approved', true)).toBe(false)
  })
  it('excludes invalid numeric marks from summary averages', () => {
    const entries: MarkEntry[] = [
      { studentId: 'student-1', status: 'scored', score: 80 },
      { studentId: 'student-2', status: 'scored', score: 140 },
    ]

    expect(summarizeMarkEntries(definition, entries)).toEqual({
      scored: 2,
      absent: 0,
      exempt: 0,
      missing: 0,
      averageScore: 80,
      averagePercentage: 80,
    })
  })
})
