// prettier-ignore
export type LeaveStatus = 'draft' | 'submitted' | 'approved' | 'rejected' | 'cancelled'
// prettier-ignore
export type LeaveRequest = Readonly<{ requestId: string; schoolId: string; staffId: string; leaveTypeId: string; startDate: string; endDate: string; workingDays: number; reason: string; status: LeaveStatus; coverStaffId?: string | undefined }>
// prettier-ignore
export type LeavePolicy = Readonly<{ annualAllowanceDays: number; carryForwardDays: number; requiresCover: boolean }>
// prettier-ignore
export type LeaveIssueCode = 'invalid_date' | 'end_before_start' | 'invalid_working_days' | 'reason_required' | 'insufficient_balance' | 'cover_required' | 'self_cover' | 'invalid_transition' | 'decision_reason_required'
// prettier-ignore
export type LeaveIssue = Readonly<{ code: LeaveIssueCode; message: string }>
// prettier-ignore
function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(value + 'T00:00:00Z')
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}
// prettier-ignore
export function validateLeaveRequest(input: Pick<LeaveRequest, 'staffId' | 'startDate' | 'endDate' | 'workingDays' | 'reason' | 'coverStaffId'>, policy: LeavePolicy, availableDays: number): LeaveIssue[] {
  const issues: LeaveIssue[] = []
  if (!validDate(input.startDate) || !validDate(input.endDate)) issues.push({ code: 'invalid_date', message: 'Enter real leave dates.' })
  else if (input.endDate < input.startDate) issues.push({ code: 'end_before_start', message: 'Leave end date cannot be before its start date.' })
  if (!Number.isInteger(input.workingDays) || input.workingDays < 1) issues.push({ code: 'invalid_working_days', message: 'Leave working days must be a positive whole number.' })
  if (input.reason.trim().length < 5 || input.reason.trim().length > 500) issues.push({ code: 'reason_required', message: 'Provide a reason between 5 and 500 characters.' })
  if (input.workingDays > availableDays) issues.push({ code: 'insufficient_balance', message: 'Requested leave exceeds the available balance.' })
  if (policy.requiresCover && !input.coverStaffId) issues.push({ code: 'cover_required', message: 'Assign cover staff before submitting this leave request.' })
  if (input.coverStaffId && input.coverStaffId === input.staffId) issues.push({ code: 'self_cover', message: 'A staff member cannot cover their own absence.' })
  return issues
}
// prettier-ignore
const leaveTransitions: Readonly<Record<LeaveStatus, readonly LeaveStatus[]>> = {
  draft: ['submitted', 'cancelled'], submitted: ['approved', 'rejected', 'cancelled'], approved: ['cancelled'], rejected: [], cancelled: [],
}
// prettier-ignore
export function canTransitionLeave(current: LeaveStatus, next: LeaveStatus): boolean {
  return leaveTransitions[current].includes(next)
}
// prettier-ignore
export function validateLeaveDecision(current: LeaveStatus, next: LeaveStatus, reason?: string): LeaveIssue[] {
  const issues: LeaveIssue[] = []
  if (!canTransitionLeave(current, next)) issues.push({ code: 'invalid_transition', message: 'This leave decision is not allowed from the current state.' })
  if ((next === 'rejected' || (current === 'approved' && next === 'cancelled')) && (!reason || reason.trim().length < 5)) issues.push({ code: 'decision_reason_required', message: 'Provide a decision reason of at least five characters.' })
  return issues
}
// prettier-ignore
export function calculateLeaveBalance(allowance: number, carryForward: number, approvedDays: number, pendingDays = 0): { available: number; afterPending: number } {
  const available = Math.max(0, allowance + carryForward - approvedDays)
  return { available, afterPending: available - pendingDays }
}
