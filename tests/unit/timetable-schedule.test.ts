import { describe, expect, it } from 'vitest'
import {
  canPublishTimetable,
  formatTimetableTime,
  validateTimetable,
  type TimetableSlot,
  type Weekday,
} from '~/modules/timetable/schedule'

const slot = (overrides: Partial<TimetableSlot> = {}): TimetableSlot => ({
  id: 'slot-1',
  weekday: 1,
  startMinute: 8 * 60,
  endMinute: 9 * 60,
  classId: 's1',
  teacherId: 't1',
  roomId: 'r1',
  cohortIds: ['cohort-a'],
  subjectId: 'math',
  ...overrides,
})

describe('timetable validation', () => {
  it('accepts a valid slot and allows back-to-back lessons', () => {
    expect(
      validateTimetable([
        slot(),
        slot({
          id: 'slot-2',
          startMinute: 9 * 60,
          endMinute: 10 * 60,
          teacherId: 't2',
          classId: 's2',
          roomId: 'r2',
          cohortIds: ['cohort-b'],
        }),
      ]),
    ).toEqual([])
  })

  it('detects teacher, class, room and learner cohort collisions', () => {
    const first = slot()
    const second = slot({
      id: 'slot-2',
      teacherId: 't1',
      classId: 's2',
      roomId: 'r1',
      cohortIds: ['cohort-a', 'cohort-b'],
    })
    const codes = validateTimetable([first, second]).map((issue) => issue.code)
    expect(codes).toContain('teacher_conflict')
    expect(codes).toContain('room_conflict')
    expect(codes).toContain('cohort_conflict')
    expect(codes).not.toContain('class_conflict')
  })

  it('detects a class collision even when teacher and room differ', () => {
    const issues = validateTimetable([
      slot(),
      slot({ id: 'slot-2', teacherId: 't2', roomId: 'r2' }),
    ])
    expect(issues.map((issue) => issue.code)).toContain('class_conflict')
  })

  it('does not report conflicts on different weekdays or non-overlapping intervals', () => {
    expect(validateTimetable([slot(), slot({ id: 'slot-2', weekday: 2 })])).toEqual([])
    expect(
      validateTimetable([slot(), slot({ id: 'slot-2', startMinute: 9 * 60, endMinute: 10 * 60 })]),
    ).toEqual([])
  })

  it('rejects invalid weekdays, times, intervals and duplicate IDs', () => {
    const issues = validateTimetable([
      slot({ weekday: 8 as Weekday }),
      slot({ id: 'bad-time', startMinute: 8.5 }),
      slot({ id: 'bad-interval', startMinute: 10 * 60, endMinute: 9 * 60 }),
      slot(),
    ])
    const codes = issues.map((issue) => issue.code)
    expect(codes).toContain('invalid_weekday')
    expect(codes).toContain('invalid_time')
    expect(codes).toContain('invalid_interval')
    expect(codes).toContain('duplicate_slot')
  })

  it('requires a non-empty valid schedule before publication', () => {
    expect(canPublishTimetable([])).toBe(false)
    expect(canPublishTimetable([slot()])).toBe(true)
    expect(canPublishTimetable([slot(), slot({ id: 'slot-2' })])).toBe(false)
  })

  it('formats minutes as 24-hour time and rejects out-of-day values', () => {
    expect(formatTimetableTime(8 * 60 + 5)).toBe('08:05')
    expect(formatTimetableTime(1440)).toBe('24:00')
    expect(() => formatTimetableTime(1441)).toThrow(RangeError)
  })
})
