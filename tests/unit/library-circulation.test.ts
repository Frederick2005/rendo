// prettier-ignore
import { describe, expect, it } from 'vitest'
// prettier-ignore
import { canRenewLoan, validateCheckout, validateLibraryPolicy, validateReturn, type LibraryLoan, type LibraryPolicy } from '~/modules/library/circulation'

// prettier-ignore
const policy: LibraryPolicy = { maxActiveLoans: 3, maxRenewals: 2, loanDays: 14 }
// prettier-ignore
const loan: LibraryLoan = { loanId: 'loan-1', schoolId: 'school-1', copyId: 'copy-1', studentId: 'student-1', checkedOutOn: '2027-01-01', dueOn: '2027-01-15', status: 'active', renewalCount: 1 }

describe('library circulation', () => {
  it('validates school loan policy limits', () => {
    expect(validateLibraryPolicy(policy)).toEqual([])
    expect(validateLibraryPolicy({ ...policy, maxRenewals: -1 })).toHaveLength(1)
  })
  it('prevents unavailable copies and exceeding borrower limits', () => {
    const base = {
      copyId: 'copy-2',
      studentId: 'student-1',
      checkoutOn: '2027-01-01',
      policy,
      activeLoansForStudent: 2,
      copyAvailable: true,
      loans: [] as LibraryLoan[],
    }
    expect(validateCheckout(base)).toEqual([])
    expect(validateCheckout({ ...base, activeLoansForStudent: 3 }).map((x) => x.code)).toContain(
      'borrower_limit',
    )
    expect(
      validateCheckout({ ...base, loans: [loan], copyId: 'copy-1' }).map((x) => x.code),
    ).toContain('duplicate_copy_loan')
  })
  it('supports renewals within the configured limit', () => {
    expect(canRenewLoan(loan, policy)).toBe(true)
    expect(canRenewLoan({ ...loan, renewalCount: 2 }, policy)).toBe(false)
  })
  it('validates returns and prevents impossible return dates', () => {
    expect(validateReturn(loan, '2027-01-10')).toEqual([])
    expect(validateReturn(loan, '2026-12-31').map((x) => x.code)).toContain(
      'return_before_checkout',
    )
    expect(
      validateReturn({ ...loan, status: 'returned' }, '2027-01-10').map((x) => x.code),
    ).toContain('loan_not_active')
  })
})
