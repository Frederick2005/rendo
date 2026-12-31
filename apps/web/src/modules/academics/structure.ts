// prettier-ignore
export type AcademicPeriodStatus = 'draft' | 'active' | 'closed'
// prettier-ignore
export type EnrolmentStatus = 'pending' | 'active' | 'completed' | 'withdrawn'
// prettier-ignore
export type AcademicDateRange = Readonly<{ startDate: string; endDate: string }>
// prettier-ignore
export type AcademicYearInput = AcademicDateRange & Readonly<{ name: string; status: AcademicPeriodStatus }>
// prettier-ignore
export type AcademicTermInput = AcademicDateRange & Readonly<{ name: string; termNumber: number; academicYearStart: string; academicYearEnd: string }>
// prettier-ignore
export type StudentEnrolmentInput = Readonly<{ startDate: string; endDate?: string; academicYearStart: string; academicYearEnd: string; status: EnrolmentStatus; statusReason?: string }>

// prettier-ignore
export type AcademicIssueCode =
  | 'missing_name' | 'invalid_date' | 'end_before_start' | 'term_number_invalid'
  | 'outside_academic_year' | 'invalid_class_code' | 'invalid_capacity'
  | 'enrolment_outside_year' | 'end_before_enrolment' | 'status_reason_required' | 'end_date_required' | 'unexpected_end_date'

// prettier-ignore
export type AcademicIssue = Readonly<{ code: AcademicIssueCode; message: string; field?: string }>

function isRealDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const parsed = new Date(value + 'T00:00:00Z')
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
}

// prettier-ignore
export function validateAcademicYear(input: AcademicYearInput): AcademicIssue[] {
  const issues: AcademicIssue[] = []
  if (!input.name.trim() || input.name.trim().length > 80) issues.push({ code: 'missing_name', message: 'Enter an academic year name.', field: 'name' })
  if (!isRealDate(input.startDate) || !isRealDate(input.endDate)) issues.push({ code: 'invalid_date', message: 'Enter real dates in YYYY-MM-DD format.' })
  else if (input.endDate <= input.startDate) issues.push({ code: 'end_before_start', message: 'Academic year end must be after its start.', field: 'endDate' })
  return issues
}

// prettier-ignore
export function validateAcademicTerm(input: AcademicTermInput): AcademicIssue[] {
  const issues: AcademicIssue[] = []
  if (!input.name.trim() || input.name.trim().length > 80) issues.push({ code: 'missing_name', message: 'Enter a term name.', field: 'name' })
  if (!Number.isInteger(input.termNumber) || input.termNumber < 1 || input.termNumber > 4) issues.push({ code: 'term_number_invalid', message: 'Term number must be between 1 and 4.', field: 'termNumber' })
  if (![input.startDate, input.endDate, input.academicYearStart, input.academicYearEnd].every(isRealDate)) issues.push({ code: 'invalid_date', message: 'Enter real dates in YYYY-MM-DD format.' })
  else {
    if (input.endDate <= input.startDate) issues.push({ code: 'end_before_start', message: 'Term end must be after its start.', field: 'endDate' })
    if (input.startDate < input.academicYearStart || input.endDate > input.academicYearEnd) issues.push({ code: 'outside_academic_year', message: 'Term dates must fall within the academic year.' })
  }
  return issues
}

// prettier-ignore
export function validateClassDefinition(input: { name: string; code: string; capacity?: number }): AcademicIssue[] {
  const issues: AcademicIssue[] = []
  if (!input.name.trim() || input.name.trim().length > 100) issues.push({ code: 'missing_name', message: 'Enter a class or stream name.', field: 'name' })
  if (!/^[A-Z0-9][A-Z0-9_-]{1,19}$/.test(input.code)) issues.push({ code: 'invalid_class_code', message: 'Use 2–20 uppercase letters, numbers, hyphens or underscores.', field: 'code' })
  if (input.capacity !== undefined && (!Number.isInteger(input.capacity) || input.capacity < 1 || input.capacity > 5000)) issues.push({ code: 'invalid_capacity', message: 'Capacity must be a whole number between 1 and 5,000.', field: 'capacity' })
  return issues
}

// prettier-ignore
export function validateStudentEnrolment(input: StudentEnrolmentInput): AcademicIssue[] {
  const issues: AcademicIssue[] = []
  if (![input.startDate, input.academicYearStart, input.academicYearEnd].every(isRealDate) || (input.endDate !== undefined && !isRealDate(input.endDate))) issues.push({ code: 'invalid_date', message: 'Enter real dates in YYYY-MM-DD format.' })
  else {
    if (input.startDate < input.academicYearStart || input.startDate > input.academicYearEnd) issues.push({ code: 'enrolment_outside_year', message: 'Enrolment start must fall within the academic year.', field: 'startDate' })
    if (input.endDate && (input.endDate < input.startDate || input.endDate > input.academicYearEnd)) issues.push({ code: 'end_before_enrolment', message: 'Enrolment end must follow its start and fall within the academic year.', field: 'endDate' })
  }
  if ((input.status === 'withdrawn' || input.status === 'completed') && !input.endDate) issues.push({ code: 'end_date_required', message: 'A completed or withdrawn enrolment requires an end date.', field: 'endDate' })
  if ((input.status === 'pending' || input.status === 'active') && input.endDate) issues.push({ code: 'unexpected_end_date', message: 'Pending and active enrolments cannot have an end date.', field: 'endDate' })
  if ((input.status === 'withdrawn') && (!input.statusReason || input.statusReason.trim().length < 5)) issues.push({ code: 'status_reason_required', message: 'Provide a reason of at least five characters for withdrawal.', field: 'statusReason' })
  return issues
}

const enrolmentTransitions: Readonly<Record<EnrolmentStatus, readonly EnrolmentStatus[]>> = {
  pending: ['active', 'withdrawn'],
  active: ['completed', 'withdrawn'],
  completed: [],
  withdrawn: ['active'],
}

// prettier-ignore
export function canTransitionEnrolmentStatus(current: EnrolmentStatus, next: EnrolmentStatus): boolean {
  return enrolmentTransitions[current].includes(next)
}
