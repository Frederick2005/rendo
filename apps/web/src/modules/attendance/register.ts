// prettier-ignore
export type AttendanceMark = 'present' | 'absent' | 'late' | 'excused'
// prettier-ignore
export type AttendanceSessionStatus = 'draft' | 'submitted' | 'approved' | 'returned' | 'locked'
// prettier-ignore
export type AttendanceEntry = Readonly<{ studentId: string; mark: AttendanceMark; arrivalTime?: string; note?: string }>
// prettier-ignore
export type AttendanceSession = Readonly<{ sessionId: string; schoolId: string; classId: string; date: string; lessonId?: string; status: AttendanceSessionStatus }>
// prettier-ignore
export type AttendanceIssueCode = 'empty_roster' | 'duplicate_roster_student' | 'duplicate_entry' | 'unknown_student' | 'missing_entry' | 'invalid_arrival_time' | 'arrival_time_not_allowed' | 'note_too_long'
// prettier-ignore
export type AttendanceIssue = Readonly<{ code: AttendanceIssueCode; message: string; studentId?: string }>
// prettier-ignore
export type AttendanceSummary = Readonly<{ present: number; absent: number; late: number; excused: number; attendanceRate: number | null }>

// prettier-ignore
export function validateAttendanceEntries(roster: readonly string[], entries: readonly AttendanceEntry[]): AttendanceIssue[] {
  const issues: AttendanceIssue[] = []
  const rosterSet = new Set<string>()
  if (roster.length === 0) issues.push({ code: 'empty_roster', message: 'A register needs at least one learner.' })
  for (const studentId of roster) {
    if (rosterSet.has(studentId)) issues.push({ code: 'duplicate_roster_student', message: 'The class roster contains a duplicate learner.', studentId })
    rosterSet.add(studentId)
  }
  const seen = new Set<string>()
  for (const entry of entries) {
    if (seen.has(entry.studentId)) {
      issues.push({ code: 'duplicate_entry', message: 'A learner can only have one mark in a register.', studentId: entry.studentId })
      continue
    }
    seen.add(entry.studentId)
    if (!rosterSet.has(entry.studentId)) {
      issues.push({ code: 'unknown_student', message: 'This learner is not in the selected class roster.', studentId: entry.studentId })
      continue
    }
    if (entry.mark === 'late') {
      if (!entry.arrivalTime || !/^([01]\d|2[0-3]):[0-5]\d$/.test(entry.arrivalTime)) issues.push({ code: 'invalid_arrival_time', message: 'Record the late learner arrival time in HH:MM format.', studentId: entry.studentId })
    } else if (entry.arrivalTime) issues.push({ code: 'arrival_time_not_allowed', message: 'Arrival time is only recorded for a late mark.', studentId: entry.studentId })
    if ((entry.mark === 'absent' || entry.mark === 'excused') && entry.note !== undefined && entry.note.trim().length > 300) issues.push({ code: 'note_too_long', message: 'Attendance notes cannot exceed 300 characters.', studentId: entry.studentId })
  }
  for (const studentId of rosterSet) if (!seen.has(studentId)) issues.push({ code: 'missing_entry', message: 'Every learner must have an attendance mark before submission.', studentId })
  return issues
}

// prettier-ignore
export function summarizeAttendance(entries: readonly AttendanceEntry[]): AttendanceSummary {
  let present = 0, absent = 0, late = 0, excused = 0
  for (const entry of entries) {
    if (entry.mark === 'present') present++
    else if (entry.mark === 'absent') absent++
    else if (entry.mark === 'late') late++
    else excused++
  }
  const counted = present + absent + late
  return { present, absent, late, excused, attendanceRate: counted > 0 ? ((present + late) / counted) * 100 : null }
}

// prettier-ignore
const transitions: Readonly<Record<AttendanceSessionStatus, readonly AttendanceSessionStatus[]>> = {
  draft: ['submitted'], submitted: ['approved', 'returned'], approved: ['locked'], returned: ['draft'], locked: [],
}
// prettier-ignore
export function canTransitionAttendance(current: AttendanceSessionStatus, next: AttendanceSessionStatus): boolean {
  return transitions[current].includes(next)
}
// prettier-ignore
export function canSubmitAttendance(roster: readonly string[], entries: readonly AttendanceEntry[]): boolean {
  return validateAttendanceEntries(roster, entries).length === 0
}
// prettier-ignore
export function validateAttendanceCorrection(input: { reason: string; requestedMark: AttendanceMark; originalMark: AttendanceMark; approvedBy?: string }): string[] {
  const issues: string[] = []
  if (input.requestedMark === input.originalMark) issues.push('The requested mark is unchanged.')
  if (input.reason.trim().length < 5 || input.reason.trim().length > 500) issues.push('Provide a correction reason between 5 and 500 characters.')
  if (input.approvedBy && !input.approvedBy.trim()) issues.push('An approval must identify the approving user.')
  return issues
}
