// prettier-ignore
import { describe, expect, it } from 'vitest'
// prettier-ignore
import { canSubmitAttendance, canTransitionAttendance, summarizeAttendance, validateAttendanceCorrection, validateAttendanceEntries, type AttendanceEntry } from '~/modules/attendance/register'

describe('attendance register', () => {
  it('requires exactly one mark for each learner in the roster', () => {
    const entries: AttendanceEntry[] = [
      { studentId: 's1', mark: 'present' },
      { studentId: 's2', mark: 'late', arrivalTime: '08:12' },
    ]
    expect(validateAttendanceEntries(['s1', 's2'], entries)).toEqual([])
    expect(canSubmitAttendance(['s1', 's2'], entries)).toBe(true)
    expect(validateAttendanceEntries(['s1', 's2', 's3'], entries).map((x) => x.code)).toContain(
      'missing_entry',
    )
  })
  it('rejects duplicate and out-of-class entries', () => {
    const entries: AttendanceEntry[] = [
      { studentId: 's1', mark: 'present' },
      { studentId: 's1', mark: 'absent' },
      { studentId: 's9', mark: 'present' },
    ]
    const codes = validateAttendanceEntries(['s1'], entries).map((x) => x.code)
    expect(codes).toContain('duplicate_entry')
    expect(codes).toContain('unknown_student')
  })
  it('requires a valid arrival time only for late marks', () => {
    expect(
      validateAttendanceEntries(
        ['s1'],
        [{ studentId: 's1', mark: 'late', arrivalTime: '25:70' }],
      ).map((x) => x.code),
    ).toContain('invalid_arrival_time')
    expect(
      validateAttendanceEntries(
        ['s1'],
        [{ studentId: 's1', mark: 'present', arrivalTime: '08:00' }],
      ).map((x) => x.code),
    ).toContain('arrival_time_not_allowed')
  })
  it('excludes excused learners from the attendance rate denominator', () => {
    expect(
      summarizeAttendance([
        { studentId: '1', mark: 'present' },
        { studentId: '2', mark: 'late' },
        { studentId: '3', mark: 'absent' },
        { studentId: '4', mark: 'excused' },
      ]),
    ).toEqual({ present: 1, absent: 1, late: 1, excused: 1, attendanceRate: 66.66666666666666 })
  })
  it('enforces review and locking transitions', () => {
    expect(canTransitionAttendance('draft', 'submitted')).toBe(true)
    expect(canTransitionAttendance('submitted', 'approved')).toBe(true)
    expect(canTransitionAttendance('approved', 'locked')).toBe(true)
    expect(canTransitionAttendance('locked', 'draft')).toBe(false)
  })
  it('requires a meaningful reason for attendance corrections', () => {
    expect(
      validateAttendanceCorrection({
        originalMark: 'present',
        requestedMark: 'absent',
        reason: 'Guardian confirmed absence',
      }),
    ).toEqual([])
    expect(
      validateAttendanceCorrection({
        originalMark: 'present',
        requestedMark: 'present',
        reason: 'ok',
      }),
    ).toHaveLength(2)
  })
})
