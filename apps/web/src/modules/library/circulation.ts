// prettier-ignore
export type LoanStatus = 'active' | 'returned' | 'overdue' | 'lost' | 'damaged'
// prettier-ignore
export type LibraryLoan = Readonly<{ loanId: string; schoolId: string; copyId: string; studentId: string; checkedOutOn: string; dueOn: string; returnedOn?: string; status: LoanStatus; renewalCount: number }>
// prettier-ignore
export type LibraryPolicy = Readonly<{ maxActiveLoans: number; maxRenewals: number; loanDays: number }>
// prettier-ignore
export type LibraryIssueCode = 'invalid_policy' | 'invalid_date' | 'duplicate_copy_loan' | 'borrower_limit' | 'copy_unavailable' | 'renewal_limit' | 'loan_not_active' | 'return_before_checkout'
// prettier-ignore
export type LibraryIssue = Readonly<{ code: LibraryIssueCode; message: string }>
// prettier-ignore
function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(value + 'T00:00:00Z')
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}
// prettier-ignore
export function validateLibraryPolicy(policy: LibraryPolicy): LibraryIssue[] {
  if (![policy.maxActiveLoans, policy.maxRenewals, policy.loanDays].every(Number.isInteger) || policy.maxActiveLoans < 1 || policy.maxRenewals < 0 || policy.loanDays < 1 || policy.loanDays > 365) return [{ code: 'invalid_policy', message: 'Loan limits must be whole numbers; active loans and loan days must be positive.' }]
  return []
}
// prettier-ignore
export function validateCheckout(input: { copyId: string; studentId: string; checkoutOn: string; policy: LibraryPolicy; activeLoansForStudent: number; copyAvailable: boolean; loans: readonly LibraryLoan[] }): LibraryIssue[] {
  const issues: LibraryIssue[] = [...validateLibraryPolicy(input.policy)]
  if (!validDate(input.checkoutOn)) issues.push({ code: 'invalid_date', message: 'Enter a real checkout date.' })
  if (!input.copyAvailable) issues.push({ code: 'copy_unavailable', message: 'This copy is not currently available.' })
  if (!Number.isInteger(input.activeLoansForStudent) || input.activeLoansForStudent < 0 || input.activeLoansForStudent >= input.policy.maxActiveLoans) issues.push({ code: 'borrower_limit', message: 'The learner has reached the active loan limit.' })
  if (input.loans.some(loan => loan.copyId === input.copyId && ['active', 'overdue'].includes(loan.status))) issues.push({ code: 'duplicate_copy_loan', message: 'A library copy can only have one active loan.' })
  return issues
}
// prettier-ignore
export function canRenewLoan(loan: LibraryLoan, policy: LibraryPolicy): boolean {
  return ['active', 'overdue'].includes(loan.status) && loan.renewalCount < policy.maxRenewals && !loan.returnedOn
}
// prettier-ignore
export function validateReturn(loan: LibraryLoan, returnedOn: string): LibraryIssue[] {
  if (!validDate(returnedOn)) return [{ code: 'invalid_date', message: 'Enter a real return date.' }]
  if (!['active', 'overdue'].includes(loan.status)) return [{ code: 'loan_not_active', message: 'Only an active or overdue loan can be returned.' }]
  if (returnedOn < loan.checkedOutOn) return [{ code: 'return_before_checkout', message: 'Return date cannot be before checkout.' }]
  return []
}
