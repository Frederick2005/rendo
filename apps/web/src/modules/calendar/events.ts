// prettier-ignore
export type CalendarEventKind = 'holiday' | 'closure' | 'exam' | 'deadline' | 'meeting' | 'activity' | 'other'
// prettier-ignore
export type CalendarEventState = 'draft' | 'published' | 'cancelled'

// prettier-ignore
export type SchoolCalendarEvent = Readonly<{
  id: string
  schoolId: string
  academicYearId: string
  title: string
  kind: CalendarEventKind
  startDate: string
  endDate: string
  startTime?: string
  endTime?: string
  allDay: boolean
  timezone: string
  audienceClassIds: readonly string[]
  state: CalendarEventState
}>

// prettier-ignore
export type CalendarIssueCode =
  | 'missing_identifier'
  | 'empty_title'
  | 'invalid_date'
  | 'invalid_date_range'
  | 'invalid_time'
  | 'invalid_time_range'
  | 'timezone_required'
  | 'duplicate_audience'
  | 'invalid_transition'

// prettier-ignore
export type CalendarIssue = Readonly<{ code: CalendarIssueCode; message: string }>

// prettier-ignore
function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(value + 'T00:00:00.000Z')
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}

// prettier-ignore
function validTime(value: string): boolean {
  return /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)
}

// prettier-ignore
export function validateCalendarEvent(event: SchoolCalendarEvent): CalendarIssue[] {
  const issues: CalendarIssue[] = []
  if (!event.id.trim() || !event.schoolId.trim() || !event.academicYearId.trim()) {
    issues.push({ code: 'missing_identifier', message: 'Calendar event requires school, academic year and event identifiers.' })
  }
  if (!event.title.trim()) issues.push({ code: 'empty_title', message: 'Calendar event title cannot be empty.' })
  if (!validDate(event.startDate) || !validDate(event.endDate)) {
    issues.push({ code: 'invalid_date', message: 'Calendar event dates must be valid calendar dates.' })
  } else if (event.endDate < event.startDate) {
    issues.push({ code: 'invalid_date_range', message: 'Calendar event end date cannot precede its start date.' })
  }
  if (!event.timezone.trim()) issues.push({ code: 'timezone_required', message: 'Calendar event requires an explicit school timezone.' })
  if (!event.allDay) {
    if (!event.startTime || !event.endTime || !validTime(event.startTime) || !validTime(event.endTime)) {
      issues.push({ code: 'invalid_time', message: 'Timed events require valid 24-hour start and end times.' })
    } else if (event.startDate === event.endDate && event.endTime <= event.startTime) {
      issues.push({ code: 'invalid_time_range', message: 'A same-day event must end after it starts.' })
    }
  }
  if (new Set(event.audienceClassIds).size !== event.audienceClassIds.length) {
    issues.push({ code: 'duplicate_audience', message: 'A class can appear only once in an event audience.' })
  }
  return issues
}

// prettier-ignore
export function canTransitionCalendarEvent(from: CalendarEventState, to: CalendarEventState): boolean {
  const allowed: Record<CalendarEventState, readonly CalendarEventState[]> = {
    draft: ['published', 'cancelled'],
    published: ['cancelled'],
    cancelled: [],
  }
  return allowed[from].includes(to)
}

// prettier-ignore
export function isSchoolClosedOn(
  events: readonly SchoolCalendarEvent[],
  schoolId: string,
  date: string,
): boolean {
  if (!validDate(date)) throw new RangeError('Date must be a valid calendar date.')
  return events.some((event) =>
    event.schoolId === schoolId &&
    event.state === 'published' &&
    (event.kind === 'holiday' || event.kind === 'closure') &&
    validDate(event.startDate) && validDate(event.endDate) &&
    event.startDate <= date && date <= event.endDate,
  )
}
