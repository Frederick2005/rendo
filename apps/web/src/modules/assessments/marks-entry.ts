export type MarkStatus = 'scored' | 'absent' | 'exempt' | 'missing'

export type MarkEntry =
  | Readonly<{ studentId: string; status: 'scored'; score: number }>
  | Readonly<{ studentId: string; status: 'absent' | 'exempt' | 'missing' }>

export type AssessmentDefinition = Readonly<{
  maxScore: number
  allowDecimalMarks: boolean
  moderationRequired: boolean
}>

export type MarkEntryIssueCode =
  | 'invalid_max_score'
  | 'empty_roster'
  | 'duplicate_roster_student'
  | 'duplicate_entry'
  | 'unknown_student'
  | 'missing_student'
  | 'missing_mark'
  | 'invalid_score'
  | 'score_out_of_range'
  | 'decimal_not_allowed'

export type MarkEntryIssue = Readonly<{
  code: MarkEntryIssueCode
  message: string
  studentId?: string
}>

export type MarkEntrySummary = Readonly<{
  scored: number
  absent: number
  exempt: number
  missing: number
  averageScore: number | null
  averagePercentage: number | null
}>

export type AssessmentStatus =
  | 'draft'
  | 'submitted'
  | 'moderation'
  | 'returned'
  | 'approved'
  | 'published'

export function validateMarkEntries(
  definition: AssessmentDefinition,
  rosterStudentIds: readonly string[],
  entries: readonly MarkEntry[],
): MarkEntryIssue[] {
  const issues: MarkEntryIssue[] = []

  if (!Number.isFinite(definition.maxScore) || definition.maxScore <= 0) {
    issues.push({
      code: 'invalid_max_score',
      message: 'The assessment maximum score must be greater than zero.',
    })
  }

  const roster = new Set<string>()
  if (rosterStudentIds.length === 0) {
    issues.push({
      code: 'empty_roster',
      message: 'An assessment must have at least one learner before submission.',
    })
  }
  for (const studentId of rosterStudentIds) {
    if (roster.has(studentId)) {
      issues.push({
        code: 'duplicate_roster_student',
        message: 'The class roster contains a duplicate learner.',
        studentId,
      })
    }
    roster.add(studentId)
  }

  const seen = new Set<string>()
  for (const entry of entries) {
    if (seen.has(entry.studentId)) {
      issues.push({
        code: 'duplicate_entry',
        message: 'A learner can have only one mark entry per assessment.',
        studentId: entry.studentId,
      })
      continue
    }
    seen.add(entry.studentId)

    if (!roster.has(entry.studentId)) {
      issues.push({
        code: 'unknown_student',
        message: 'This learner is not part of the assessment roster.',
        studentId: entry.studentId,
      })
      continue
    }

    if (entry.status === 'missing') {
      issues.push({
        code: 'missing_mark',
        message: 'A mark is still missing. Record a score, absence or exemption before submission.',
        studentId: entry.studentId,
      })
    }

    if (entry.status !== 'scored') continue

    if (!Number.isFinite(entry.score)) {
      issues.push({
        code: 'invalid_score',
        message: 'The mark must be a finite number.',
        studentId: entry.studentId,
      })
      continue
    }

    if (entry.score < 0 || entry.score > definition.maxScore) {
      issues.push({
        code: 'score_out_of_range',
        message: 'The mark must be between 0 and ' + definition.maxScore + '.',
        studentId: entry.studentId,
      })
    }

    if (!definition.allowDecimalMarks && !Number.isInteger(entry.score)) {
      issues.push({
        code: 'decimal_not_allowed',
        message: 'This assessment accepts whole-number marks only.',
        studentId: entry.studentId,
      })
    }
  }

  for (const studentId of roster) {
    if (!seen.has(studentId)) {
      issues.push({
        code: 'missing_student',
        message: 'This learner has no entry in the assessment register.',
        studentId,
      })
    }
  }

  return issues
}

export function summarizeMarkEntries(
  definition: AssessmentDefinition,
  entries: readonly MarkEntry[],
): MarkEntrySummary {
  let scored = 0
  let absent = 0
  let exempt = 0
  let missing = 0
  let totalScore = 0
  let validScored = 0

  for (const entry of entries) {
    switch (entry.status) {
      case 'scored':
        scored += 1
        if (
          Number.isFinite(entry.score) &&
          entry.score >= 0 &&
          entry.score <= definition.maxScore &&
          (definition.allowDecimalMarks || Number.isInteger(entry.score))
        ) {
          totalScore += entry.score
          validScored += 1
        }
        break
      case 'absent':
        absent += 1
        break
      case 'exempt':
        exempt += 1
        break
      case 'missing':
        missing += 1
        break
    }
  }

  const averageScore = validScored > 0 ? totalScore / validScored : null
  const averagePercentage =
    averageScore !== null && Number.isFinite(definition.maxScore) && definition.maxScore > 0
      ? (averageScore / definition.maxScore) * 100
      : null

  return {
    scored,
    absent,
    exempt,
    missing,
    averageScore,
    averagePercentage,
  }
}

export function canSubmitAssessment(
  definition: AssessmentDefinition,
  rosterStudentIds: readonly string[],
  entries: readonly MarkEntry[],
): boolean {
  return validateMarkEntries(definition, rosterStudentIds, entries).length === 0
}

export function canTransitionAssessment(
  current: AssessmentStatus,
  next: AssessmentStatus,
  moderationRequired: boolean,
): boolean {
  switch (current) {
    case 'draft':
      return next === 'submitted'
    case 'submitted':
      return moderationRequired ? next === 'moderation' : next === 'approved'
    case 'moderation':
      return next === 'approved' || next === 'returned'
    case 'returned':
      return next === 'draft'
    case 'approved':
      return next === 'published'
    case 'published':
      return false
  }
}
