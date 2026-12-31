// prettier-ignore
import { describe, expect, it } from 'vitest'
// prettier-ignore
import { calculateLeaveBalance, canTransitionLeave, validateLeaveDecision, validateLeaveRequest, type LeavePolicy } from '~/modules/staff/leave'

// prettier-ignore
const policy: LeavePolicy = { annualAllowanceDays: 21, carryForwardDays: 3, requiresCover: true }

describe('staff leave management', () => {
  it('validates dates, balances, reasons and cover assignments', () => {
    const request = {
      staffId: 'staff-1',
      startDate: '2027-02-01',
      endDate: '2027-02-05',
      workingDays: 5,
      reason: 'Family responsibility',
      coverStaffId: 'staff-2',
    }
    expect(validateLeaveRequest(request, policy, 10)).toEqual([])
    expect(
      validateLeaveRequest({ ...request, coverStaffId: undefined }, policy, 10).map((x) => x.code),
    ).toContain('cover_required')
    expect(validateLeaveRequest(request, policy, 4).map((x) => x.code)).toContain(
      'insufficient_balance',
    )
  })
  it('prevents self-cover and invalid date ranges', () => {
    const request = {
      staffId: 'staff-1',
      startDate: '2027-02-05',
      endDate: '2027-02-01',
      workingDays: 2,
      reason: 'Family responsibility',
      coverStaffId: 'staff-1',
    }
    expect(validateLeaveRequest(request, policy, 10).map((x) => x.code)).toContain(
      'end_before_start',
    )
    expect(validateLeaveRequest(request, policy, 10).map((x) => x.code)).toContain('self_cover')
  })
  it('tracks approval and prevents reusing terminal requests', () => {
    expect(canTransitionLeave('submitted', 'approved')).toBe(true)
    expect(canTransitionLeave('approved', 'cancelled')).toBe(true)
    expect(canTransitionLeave('rejected', 'submitted')).toBe(false)
    expect(validateLeaveDecision('submitted', 'rejected').map((x) => x.code)).toContain(
      'decision_reason_required',
    )
  })
  it('calculates remaining leave without allowing negative available balance', () => {
    expect(calculateLeaveBalance(21, 3, 8, 4)).toEqual({ available: 16, afterPending: 12 })
    expect(calculateLeaveBalance(10, 0, 12)).toEqual({ available: 0, afterPending: 0 })
  })
})
