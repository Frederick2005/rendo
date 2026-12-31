// prettier-ignore
export type BehaviourSeverity = 'low' | 'moderate' | 'high' | 'critical'
// prettier-ignore
export type BehaviourCaseState = 'recorded' | 'under_review' | 'action_planned' | 'resolved' | 'closed'
// prettier-ignore
export type CaseAccessLevel = 'pastoral_team' | 'senior_leadership' | 'designated_safeguarding'

// prettier-ignore
export type BehaviourCase = Readonly<{
  id: string
  schoolId: string
  learnerId: string
  recordedBy: string
  occurredAt: string
  categoryId: string
  summary: string
  severity: BehaviourSeverity
  state: BehaviourCaseState
  accessLevel: CaseAccessLevel
  assignedTo?: string
}>

// prettier-ignore
export type BehaviourIssueCode =
  | 'missing_identifier'
  | 'invalid_timestamp'
  | 'empty_summary'
  | 'invalid_transition'
  | 'assignment_required'
  | 'resolution_reason_required'
  | 'access_escalation_required'
  | 'cross_school_case'

// prettier-ignore
export type BehaviourIssue = Readonly<{ code: BehaviourIssueCode; message: string }>

// prettier-ignore
const accessRank: Record<CaseAccessLevel, number> = {
  pastoral_team: 1,
  senior_leadership: 2,
  designated_safeguarding: 3,
}

// prettier-ignore
const allowedTransitions: Record<BehaviourCaseState, readonly BehaviourCaseState[]> = {
  recorded: ['under_review'],
  under_review: ['action_planned', 'resolved'],
  action_planned: ['resolved', 'under_review'],
  resolved: ['closed', 'under_review'],
  closed: [],
}

// prettier-ignore
function validIso(value: string): boolean {
  if (!value.trim()) return false
  const parsed = new Date(value)
  return Number.isFinite(parsed.getTime()) && parsed.toISOString() === value
}

// prettier-ignore
export function validateBehaviourCase(caseRecord: BehaviourCase): BehaviourIssue[] {
  const issues: BehaviourIssue[] = []
  if (!caseRecord.id.trim() || !caseRecord.schoolId.trim() || !caseRecord.learnerId.trim() ||
    !caseRecord.recordedBy.trim() || !caseRecord.categoryId.trim()) {
    issues.push({ code: 'missing_identifier', message: 'A case requires school, learner, reporter and category identifiers.' })
  }
  if (!validIso(caseRecord.occurredAt)) issues.push({ code: 'invalid_timestamp', message: 'Occurrence time must be a valid ISO-8601 timestamp.' })
  if (!caseRecord.summary.trim()) issues.push({ code: 'empty_summary', message: 'A concise case summary is required.' })
  if (caseRecord.severity === 'critical' && caseRecord.accessLevel === 'pastoral_team') {
    issues.push({ code: 'access_escalation_required', message: 'Critical cases require senior leadership or designated safeguarding access.' })
  }
  if (caseRecord.state !== 'recorded' && !caseRecord.assignedTo?.trim()) {
    issues.push({ code: 'assignment_required', message: 'Cases progressing beyond recorded must have an assigned responsible person.' })
  }
  return issues
}

// prettier-ignore
export function canTransitionBehaviourCase(from: BehaviourCaseState, to: BehaviourCaseState): boolean {
  return allowedTransitions[from].includes(to)
}

// prettier-ignore
export function validateBehaviourTransition(input: {
  from: BehaviourCaseState
  to: BehaviourCaseState
  reason?: string
  assignedTo?: string
}): BehaviourIssue[] {
  const issues: BehaviourIssue[] = []
  if (!canTransitionBehaviourCase(input.from, input.to)) {
    issues.push({ code: 'invalid_transition', message: 'This case status transition is not allowed.' })
  }
  if (input.to === 'closed' && (!input.reason || input.reason.trim().length < 5)) {
    issues.push({ code: 'resolution_reason_required', message: 'Closing a case requires a meaningful closure reason.' })
  }
  if (input.to !== 'closed' && input.to !== 'recorded' && !input.assignedTo?.trim()) {
    issues.push({ code: 'assignment_required', message: 'An active case must have a responsible person.' })
  }
  return issues
}

// prettier-ignore
export function canAccessBehaviourCase(
  actorSchoolId: string,
  caseSchoolId: string,
  actorAccessLevel: CaseAccessLevel,
  caseAccessLevel: CaseAccessLevel,
): boolean {
  return actorSchoolId === caseSchoolId && accessRank[actorAccessLevel] >= accessRank[caseAccessLevel]
}
