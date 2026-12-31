export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7

export type TimetableSlot = Readonly<{
  id: string
  weekday: Weekday
  startMinute: number
  endMinute: number
  classId: string
  teacherId: string
  roomId?: string
  cohortIds?: readonly string[]
  subjectId: string
}>

export type TimetableIssueCode =
  | 'missing_identifier'
  | 'invalid_weekday'
  | 'invalid_time'
  | 'invalid_interval'
  | 'duplicate_slot'
  | 'teacher_conflict'
  | 'class_conflict'
  | 'room_conflict'
  | 'cohort_conflict'
  | 'missing_cohort'

export type TimetableIssue = Readonly<{
  code: TimetableIssueCode
  message: string
  slotId: string
  conflictingSlotId?: string
}>

const isValidMinute = (minute: number): boolean =>
  Number.isInteger(minute) && minute >= 0 && minute <= 1440

const overlaps = (a: TimetableSlot, b: TimetableSlot): boolean =>
  a.weekday === b.weekday && a.startMinute < b.endMinute && b.startMinute < a.endMinute

function sharedCohort(a: TimetableSlot, b: TimetableSlot): boolean {
  const cohortsA = new Set(a.cohortIds ?? [])
  return (b.cohortIds ?? []).some((cohortId) => cohortsA.has(cohortId))
}

export function validateTimetable(slots: readonly TimetableSlot[]): TimetableIssue[] {
  const issues: TimetableIssue[] = []
  const seenIds = new Set<string>()

  for (const slot of slots) {
    if (
      !slot.id.trim() ||
      !slot.classId.trim() ||
      !slot.teacherId.trim() ||
      !slot.subjectId.trim()
    ) {
      issues.push({
        code: 'missing_identifier',
        message: 'Each slot needs an ID, class, teacher and subject.',
        slotId: slot.id,
      })
    }
    if (!Number.isInteger(slot.weekday) || slot.weekday < 1 || slot.weekday > 7) {
      issues.push({
        code: 'invalid_weekday',
        message: 'Weekday must be between 1 (Monday) and 7 (Sunday).',
        slotId: slot.id,
      })
    }
    if (!isValidMinute(slot.startMinute) || !isValidMinute(slot.endMinute)) {
      issues.push({
        code: 'invalid_time',
        message: 'Slot times must be whole minutes within the day.',
        slotId: slot.id,
      })
    } else if (slot.endMinute <= slot.startMinute) {
      issues.push({
        code: 'invalid_interval',
        message: 'A slot must end after it starts and cannot cross midnight.',
        slotId: slot.id,
      })
    }
    if (slot.cohortIds?.some((id) => !id.trim())) {
      issues.push({
        code: 'missing_cohort',
        message: 'Cohort identifiers cannot be empty.',
        slotId: slot.id,
      })
    }
    if (seenIds.has(slot.id)) {
      issues.push({
        code: 'duplicate_slot',
        message: 'Timetable slot IDs must be unique.',
        slotId: slot.id,
      })
    }
    seenIds.add(slot.id)
  }

  for (let i = 0; i < slots.length; i += 1) {
    const current = slots[i]
    if (!current) continue
    for (let j = i + 1; j < slots.length; j += 1) {
      const other = slots[j]
      if (!other || !overlaps(current, other)) continue

      if (current.teacherId && current.teacherId === other.teacherId) {
        issues.push({
          code: 'teacher_conflict',
          message: 'A teacher cannot teach overlapping slots.',
          slotId: current.id,
          conflictingSlotId: other.id,
        })
      }
      if (current.classId && current.classId === other.classId) {
        issues.push({
          code: 'class_conflict',
          message: 'A class cannot attend overlapping slots.',
          slotId: current.id,
          conflictingSlotId: other.id,
        })
      }
      if (current.roomId && current.roomId === other.roomId) {
        issues.push({
          code: 'room_conflict',
          message: 'A room cannot host overlapping slots.',
          slotId: current.id,
          conflictingSlotId: other.id,
        })
      }
      if (sharedCohort(current, other)) {
        issues.push({
          code: 'cohort_conflict',
          message: 'A learner cohort cannot be assigned to overlapping slots.',
          slotId: current.id,
          conflictingSlotId: other.id,
        })
      }
    }
  }

  return issues
}

export function canPublishTimetable(slots: readonly TimetableSlot[]): boolean {
  return slots.length > 0 && validateTimetable(slots).length === 0
}

export function formatTimetableTime(minuteOfDay: number): string {
  if (!isValidMinute(minuteOfDay))
    throw new RangeError('Time must be a whole minute between 0 and 1440.')
  const hours = Math.floor(minuteOfDay / 60)
    .toString()
    .padStart(2, '0')
  const minutes = (minuteOfDay % 60).toString().padStart(2, '0')
  return hours + ':' + minutes
}
