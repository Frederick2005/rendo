// prettier-ignore
export type SupportPlanState = 'draft' | 'active' | 'under_review' | 'closed'
// prettier-ignore
export type SupportPlanAccess = 'assigned_staff' | 'support_team' | 'designated_lead'

// prettier-ignore
export type SupportPlan = Readonly<{
  id: string
  schoolId: string
  learnerId: string
  ownerId: string
  title: string
  supportNeeds: readonly string[]
  accommodations: readonly string[]
  startDate: string
  reviewDate: string
  endDate?: string
  state: SupportPlanState
  accessLevel: SupportPlanAccess
}>

// prettier-ignore
export type SupportPlanIssueCode =
  | 'missing_identifier'
  | 'empty_title'
  | 'missing_support_need'
  | 'missing_accommodation'
  | 'invalid_date'
  | 'invalid_date_range'
  | 'review_after_end'
  | 'invalid_transition'
  | 'access_denied'

// prettier-ignore
export type SupportPlanIssue = Readonly<{ code: SupportPlanIssueCode; message: string }>

// prettier-ignore
const accessRank: Record<SupportPlanAccess, number> = {
  assigned_staff: 1,
  support_team: 2,
  designated_lead: 3,
}

// prettier-ignore
const transitions: Record<SupportPlanState, readonly SupportPlanState[]> = {
  draft: ['active', 'closed'],
  active: ['under_review', 'closed'],
  under_review: ['active', 'closed'],
  closed: [],
}

// prettier-ignore
function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(value + 'T00:00:00.000Z')
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}

// prettier-ignore
export function validateSupportPlan(plan: SupportPlan): SupportPlanIssue[] {
  const issues: SupportPlanIssue[] = []
  if (!plan.id.trim() || !plan.schoolId.trim() || !plan.learnerId.trim() || !plan.ownerId.trim()) {
    issues.push({ code: 'missing_identifier', message: 'Support plan requires school, learner and responsible owner identifiers.' })
  }
  if (!plan.title.trim()) issues.push({ code: 'empty_title', message: 'Support plan title cannot be empty.' })
  if (plan.supportNeeds.length === 0 || plan.supportNeeds.some((item) => !item.trim())) {
    issues.push({ code: 'missing_support_need', message: 'At least one clearly described support need is required.' })
  }
  if (plan.accommodations.length === 0 || plan.accommodations.some((item) => !item.trim())) {
    issues.push({ code: 'missing_accommodation', message: 'At least one accommodation or support action is required.' })
  }
  if (!validDate(plan.startDate) || !validDate(plan.reviewDate) || (plan.endDate !== undefined && !validDate(plan.endDate))) {
    issues.push({ code: 'invalid_date', message: 'Plan dates must be valid calendar dates.' })
  } else {
    if (plan.reviewDate < plan.startDate || (plan.endDate && plan.endDate < plan.startDate)) {
      issues.push({ code: 'invalid_date_range', message: 'Review and end dates cannot precede the plan start date.' })
    }
    if (plan.endDate && plan.reviewDate > plan.endDate) {
      issues.push({ code: 'review_after_end', message: 'Review date cannot be later than the plan end date.' })
    }
  }
  return issues
}

// prettier-ignore
export function canTransitionSupportPlan(from: SupportPlanState, to: SupportPlanState): boolean {
  return transitions[from].includes(to)
}

// prettier-ignore
export function canAccessSupportPlan(
  actorSchoolId: string,
  planSchoolId: string,
  actorAccess: SupportPlanAccess,
  requiredAccess: SupportPlanAccess,
): boolean {
  return actorSchoolId === planSchoolId && accessRank[actorAccess] >= accessRank[requiredAccess]
}
