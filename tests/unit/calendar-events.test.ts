// prettier-ignore
import { describe, expect, it } from 'vitest'
// prettier-ignore
import {
  canTransitionCalendarEvent,
  isSchoolClosedOn,
  validateCalendarEvent,
  type SchoolCalendarEvent,
} from '~/modules/calendar/events'

// prettier-ignore
const event = (overrides: Partial<SchoolCalendarEvent> = {}): SchoolCalendarEvent => ({
  id: 'event-1',
  schoolId: 'school-1',
  academicYearId: 'year-1',
  title: 'Term holiday',
  kind: 'holiday',
  startDate: '2026-12-20',
  endDate: '2026-12-31',
  allDay: true,
  timezone: 'Africa/Kampala',
  audienceClassIds: [],
  state: 'published',
  ...overrides,
})

// prettier-ignore
describe('school calendar events', () => {
  it('accepts valid all-day school events', () => {
    expect(validateCalendarEvent(event())).toEqual([])
  })

  it('validates dates, date ranges, title and timezone', () => {
    const issues = validateCalendarEvent(event({
      title: ' ',
      startDate: 'not-a-date',
      endDate: '2026-12-01',
      timezone: '',
    }))
    expect(issues.map((issue) => issue.code)).toContain('empty_title')
    expect(issues.map((issue) => issue.code)).toContain('invalid_date')
    expect(issues.map((issue) => issue.code)).toContain('timezone_required')
  })

  it('validates timed event boundaries', () => {
    const issues = validateCalendarEvent(event({
      kind: 'exam',
      allDay: false,
      startDate: '2026-12-20',
      endDate: '2026-12-20',
      startTime: '14:00',
      endTime: '13:30',
    }))
    expect(issues.map((issue) => issue.code)).toContain('invalid_time_range')
  })

  it('rejects duplicate class audience identifiers', () => {
    expect(validateCalendarEvent(event({ audienceClassIds: ['class-1', 'class-1'] })).map((issue) => issue.code)).toContain('duplicate_audience')
  })

  it('enforces publication and cancellation transitions', () => {
    expect(canTransitionCalendarEvent('draft', 'published')).toBe(true)
    expect(canTransitionCalendarEvent('published', 'cancelled')).toBe(true)
    expect(canTransitionCalendarEvent('cancelled', 'published')).toBe(false)
  })

  it('recognizes published holidays and closures only for the correct school', () => {
    const events = [event(), event({ id: 'event-2', schoolId: 'school-2' }), event({ id: 'event-3', state: 'draft', kind: 'closure' })]
    expect(isSchoolClosedOn(events, 'school-1', '2026-12-25')).toBe(true)
    expect(isSchoolClosedOn(events, 'school-1', '2027-01-02')).toBe(false)
    expect(isSchoolClosedOn(events, 'school-3', '2026-12-25')).toBe(false)
    expect(() => isSchoolClosedOn(events, 'school-1', 'not-a-date')).toThrow(RangeError)
  })
})
