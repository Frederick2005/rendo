export type StudentLifecycleStatus =
  'applicant' | 'admitted' | 'enrolled' | 'withdrawn' | 'graduated' | 'archived'

export type StudentSex = 'female' | 'male' | 'not_recorded'

export type StudentRecordInput = Readonly<{
  admissionNumber?: string | undefined
  firstName: string
  lastName: string
  otherNames?: string
  dateOfBirth?: string
  sex: StudentSex
  status: StudentLifecycleStatus
  admissionDate?: string | undefined
  leavingDate?: string | undefined
}>

export type GuardianLinkInput = Readonly<{
  guardianId: string
  relationship: string
  isPrimaryContact: boolean
  canReceiveAcademicUpdates: boolean
  canReceiveFinanceUpdates: boolean
}>

export type StudentRecordIssueCode =
  | 'invalid_admission_number'
  | 'missing_first_name'
  | 'missing_last_name'
  | 'invalid_name'
  | 'invalid_date'
  | 'birth_date_in_future'
  | 'admission_before_birth'
  | 'leaving_before_admission'
  | 'enrolled_without_admission_date'
  | 'leaving_date_required'
  | 'duplicate_guardian'
  | 'missing_guardian_relationship'
  | 'multiple_primary_guardians'

export type StudentRecordIssue = Readonly<{
  code: StudentRecordIssueCode
  message: string
  field?: keyof StudentRecordInput | 'guardians'
}>

const clean = (value: string | undefined): string => value?.trim() ?? ''
const validDate = (value: string | undefined): boolean => {
  if (value === undefined) return true
  if (value.length !== 10 || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const parsed = new Date(value + 'T00:00:00Z')
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
}

export function validateStudentRecord(
  input: StudentRecordInput,
  guardians: readonly GuardianLinkInput[] = [],
  today = new Date().toISOString().slice(0, 10),
): StudentRecordIssue[] {
  const issues: StudentRecordIssue[] = []
  const admissionNumber = clean(input.admissionNumber)
  if (
    admissionNumber &&
    (admissionNumber.length > 40 || !/^[A-Za-z0-9][A-Za-z0-9./_-]*$/.test(admissionNumber))
  ) {
    issues.push({
      code: 'invalid_admission_number',
      message: 'Use up to 40 letters, numbers, dots, slashes, underscores or hyphens.',
      field: 'admissionNumber',
    })
  }

  for (const [field, value] of [
    ['firstName', input.firstName],
    ['lastName', input.lastName],
  ] as const) {
    if (!clean(value)) {
      issues.push({
        code: field === 'firstName' ? 'missing_first_name' : 'missing_last_name',
        message: 'This name is required.',
        field,
      })
    } else if (clean(value).length > 100) {
      issues.push({ code: 'invalid_name', message: 'Names must not exceed 100 characters.', field })
    }
  }
  if (clean(input.otherNames).length > 100) {
    issues.push({
      code: 'invalid_name',
      message: 'Other names must not exceed 100 characters.',
      field: 'otherNames',
    })
  }

  for (const [field, value] of [
    ['dateOfBirth', input.dateOfBirth],
    ['admissionDate', input.admissionDate],
    ['leavingDate', input.leavingDate],
  ] as const) {
    if (!validDate(value)) {
      issues.push({
        code: 'invalid_date',
        message: 'Enter a real date in YYYY-MM-DD format.',
        field,
      })
    }
  }
  if (input.dateOfBirth && validDate(input.dateOfBirth) && input.dateOfBirth > today) {
    issues.push({
      code: 'birth_date_in_future',
      message: 'Date of birth cannot be in the future.',
      field: 'dateOfBirth',
    })
  }
  if (input.dateOfBirth && input.admissionDate && input.admissionDate < input.dateOfBirth) {
    issues.push({
      code: 'admission_before_birth',
      message: 'Admission date cannot be before date of birth.',
      field: 'admissionDate',
    })
  }
  if (input.admissionDate && input.leavingDate && input.leavingDate < input.admissionDate) {
    issues.push({
      code: 'leaving_before_admission',
      message: 'Leaving date cannot be before admission date.',
      field: 'leavingDate',
    })
  }
  if ((input.status === 'admitted' || input.status === 'enrolled') && !input.admissionDate) {
    issues.push({
      code: 'enrolled_without_admission_date',
      message: 'An admission date is required for admitted or enrolled learners.',
      field: 'admissionDate',
    })
  }
  if ((input.status === 'withdrawn' || input.status === 'graduated') && !input.leavingDate) {
    issues.push({
      code: 'leaving_date_required',
      message: 'A leaving date is required when a learner withdraws or graduates.',
      field: 'leavingDate',
    })
  }

  const seenGuardians = new Set<string>()
  let primaryCount = 0
  for (const guardian of guardians) {
    if (seenGuardians.has(guardian.guardianId)) {
      issues.push({
        code: 'duplicate_guardian',
        message: 'A guardian can only be linked once to a learner.',
        field: 'guardians',
      })
    }
    seenGuardians.add(guardian.guardianId)
    if (!clean(guardian.relationship)) {
      issues.push({
        code: 'missing_guardian_relationship',
        message: 'Specify how each guardian is related to the learner.',
        field: 'guardians',
      })
    }
    if (guardian.isPrimaryContact) primaryCount += 1
  }
  if (primaryCount > 1) {
    issues.push({
      code: 'multiple_primary_guardians',
      message: 'Only one linked guardian can be the primary contact.',
      field: 'guardians',
    })
  }
  return issues
}

const transitions: Readonly<Record<StudentLifecycleStatus, readonly StudentLifecycleStatus[]>> = {
  applicant: ['admitted', 'archived'],
  admitted: ['enrolled', 'withdrawn', 'archived'],
  enrolled: ['withdrawn', 'graduated'],
  withdrawn: ['enrolled', 'archived'],
  graduated: ['archived'],
  archived: [],
}

export function canTransitionStudentStatus(
  current: StudentLifecycleStatus,
  next: StudentLifecycleStatus,
): boolean {
  return transitions[current].includes(next)
}
