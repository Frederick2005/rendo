// prettier-ignore
export type AssignmentState = 'draft' | 'published' | 'closed' | 'archived'
// prettier-ignore
export type SubmissionState = 'submitted' | 'returned' | 'resubmitted' | 'graded' | 'withdrawn'

// prettier-ignore
export type Assignment = Readonly<{
  id: string
  schoolId: string
  academicYearId: string
  classId: string
  subjectId: string
  teacherId: string
  title: string
  instructions: string
  publishedAt?: string | undefined
  dueAt?: string
  maxScore?: number | undefined
  allowLateSubmission: boolean
  maxAttempts: number
  state: AssignmentState
}>

// prettier-ignore
export type AssignmentSubmission = Readonly<{
  id: string
  assignmentId: string
  schoolId: string
  learnerId: string
  attempt: number
  submittedAt: string
  state: SubmissionState
  attachmentIds: readonly string[]
  score?: number
  feedback?: string
}>

// prettier-ignore
export type LearningIssueCode =
  | 'missing_identifier'
  | 'empty_title'
  | 'invalid_timestamp'
  | 'invalid_due_date'
  | 'invalid_score'
  | 'invalid_attempt_limit'
  | 'invalid_transition'
  | 'assignment_not_open'
  | 'late_submission'
  | 'attempt_limit_reached'
  | 'duplicate_submission'
  | 'cross_school_submission'
  | 'wrong_assignment'
  | 'empty_feedback'
  | 'duplicate_attachment'

// prettier-ignore
export type LearningIssue = Readonly<{ code: LearningIssueCode; message: string }>

// prettier-ignore
function validIso(value: string): boolean {
  if (!value.trim()) return false
  const date = new Date(value)
  return Number.isFinite(date.getTime()) && date.toISOString() === value
}

// prettier-ignore
export function validateAssignment(assignment: Assignment): LearningIssue[] {
  const issues: LearningIssue[] = []
  if (!assignment.id.trim() || !assignment.schoolId.trim() || !assignment.academicYearId.trim() ||
    !assignment.classId.trim() || !assignment.subjectId.trim() || !assignment.teacherId.trim()) {
    issues.push({ code: 'missing_identifier', message: 'Assignment requires school, year, class, subject and teacher identifiers.' })
  }
  if (!assignment.title.trim()) issues.push({ code: 'empty_title', message: 'Assignment title cannot be empty.' })
  if (assignment.publishedAt && !validIso(assignment.publishedAt)) {
    issues.push({ code: 'invalid_timestamp', message: 'Publication time must be a valid ISO-8601 timestamp.' })
  }
  if (assignment.dueAt && !validIso(assignment.dueAt)) {
    issues.push({ code: 'invalid_timestamp', message: 'Due time must be a valid ISO-8601 timestamp.' })
  }
  if (assignment.publishedAt && assignment.dueAt && validIso(assignment.publishedAt) && validIso(assignment.dueAt) &&
    Date.parse(assignment.dueAt) < Date.parse(assignment.publishedAt)) {
    issues.push({ code: 'invalid_due_date', message: 'Due time cannot be earlier than publication time.' })
  }
  if (assignment.maxScore !== undefined && (!Number.isFinite(assignment.maxScore) || assignment.maxScore <= 0)) {
    issues.push({ code: 'invalid_score', message: 'Maximum score must be a positive number.' })
  }
  if (!Number.isInteger(assignment.maxAttempts) || assignment.maxAttempts < 1 || assignment.maxAttempts > 20) {
    issues.push({ code: 'invalid_attempt_limit', message: 'Attempt limit must be a whole number between 1 and 20.' })
  }
  if (assignment.state === 'published' && !assignment.publishedAt) {
    issues.push({ code: 'invalid_timestamp', message: 'A published assignment must have a publication timestamp.' })
  }
  return issues
}

// prettier-ignore
export function canTransitionAssignment(from: AssignmentState, to: AssignmentState): boolean {
  const allowed: Record<AssignmentState, readonly AssignmentState[]> = {
    draft: ['published', 'archived'],
    published: ['closed', 'archived'],
    closed: ['published', 'archived'],
    archived: [],
  }
  return allowed[from].includes(to)
}

// prettier-ignore
export function validateSubmission(
  assignment: Assignment,
  submission: AssignmentSubmission,
  previousAttempts: readonly AssignmentSubmission[],
): LearningIssue[] {
  const issues: LearningIssue[] = []
  if (submission.schoolId !== assignment.schoolId) issues.push({ code: 'cross_school_submission', message: 'Submission and assignment must belong to the same school.' })
  if (submission.assignmentId !== assignment.id) issues.push({ code: 'wrong_assignment', message: 'Submission references a different assignment.' })
  if (!submission.id.trim() || !submission.learnerId.trim() || !validIso(submission.submittedAt)) {
    issues.push({ code: 'missing_identifier', message: 'Submission requires an ID, learner and valid submission timestamp.' })
  }
  if (assignment.state !== 'published') {
    issues.push({ code: 'assignment_not_open', message: 'Only published assignments accept submissions.' })
  }
  if (assignment.dueAt && Date.parse(submission.submittedAt) > Date.parse(assignment.dueAt) && !assignment.allowLateSubmission) {
    issues.push({ code: 'late_submission', message: 'Late submission is not enabled for this assignment.' })
  }
  const attemptsForLearner = previousAttempts.filter((item) =>
    item.assignmentId === assignment.id && item.learnerId === submission.learnerId && item.state !== 'withdrawn',
  )
  if (attemptsForLearner.some((item) => item.id === submission.id || item.attempt === submission.attempt)) {
    issues.push({ code: 'duplicate_submission', message: 'Submission ID and attempt number must be unique for this learner.' })
  }
  if (submission.attempt !== attemptsForLearner.length + 1 || submission.attempt > assignment.maxAttempts) {
    issues.push({ code: 'attempt_limit_reached', message: 'Attempt number must be the next available attempt and within the configured limit.' })
  }
  if (new Set(submission.attachmentIds).size !== submission.attachmentIds.length) {
    issues.push({ code: 'duplicate_attachment', message: 'A submission cannot attach the same file more than once.' })
  }
  if (submission.score !== undefined &&
    (assignment.maxScore === undefined || !Number.isFinite(submission.score) || submission.score < 0 || submission.score > assignment.maxScore)) {
    issues.push({ code: 'invalid_score', message: 'Score must be between zero and the configured maximum score.' })
  }
  return issues
}

// prettier-ignore
export function validateGrading(
  assignment: Assignment,
  score: number,
  feedback: string,
): LearningIssue[] {
  const issues: LearningIssue[] = []
  if (assignment.maxScore === undefined || !Number.isFinite(score) || score < 0 || score > assignment.maxScore) {
    issues.push({ code: 'invalid_score', message: 'Grade must be within the configured assignment score range.' })
  }
  if (!feedback.trim()) issues.push({ code: 'empty_feedback', message: 'Teacher feedback is required before returning graded work.' })
  return issues
}

// prettier-ignore
export function isSubmissionLate(assignment: Assignment, submittedAt: string): boolean {
  if (!assignment.dueAt || !validIso(submittedAt) || !validIso(assignment.dueAt)) return false
  return Date.parse(submittedAt) > Date.parse(assignment.dueAt)
}
