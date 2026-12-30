export type StudentIdFormat = Readonly<{
  prefix: string
  includeYear: boolean
  padding: number
}>

export type StudentIdFormatIssue =
  | 'invalid_prefix'
  | 'invalid_year'
  | 'invalid_sequence'
  | 'invalid_padding'

export function validateStudentIdFormat(format: StudentIdFormat): StudentIdFormatIssue[] {
  const issues: StudentIdFormatIssue[] = []
  if (!/^[A-Z0-9]{2,10}$/.test(format.prefix)) issues.push('invalid_prefix')
  if (!Number.isInteger(format.padding) || format.padding < 3 || format.padding > 9) {
    issues.push('invalid_padding')
  }
  return issues
}

/**
 * Formats a sequence already allocated by PostgreSQL.
 * This function deliberately does not allocate numbers: the database counter
 * is the concurrency-safe source of truth across devices and application servers.
 */
export function formatStudentNumber(
  format: StudentIdFormat,
  year: number,
  sequence: number,
): string {
  const issues = validateStudentIdFormat(format)
  if (issues.length > 0) throw new Error('Invalid student ID format: ' + issues.join(', '))
  if (!Number.isInteger(year) || year < 1900 || year > 9999) {
    throw new Error('Student ID year must be a four-digit year.')
  }
  if (!Number.isSafeInteger(sequence) || sequence < 1) {
    throw new Error('Student ID sequence must be a positive safe integer.')
  }
  const parts = [format.prefix]
  if (format.includeYear) parts.push(String(year))
  parts.push(String(sequence).padStart(format.padding, '0'))
  return parts.join('-')
}
