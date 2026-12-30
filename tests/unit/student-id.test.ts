import { describe, expect, it } from 'vitest'
import { formatStudentNumber, validateStudentIdFormat } from '~/modules/students/student-id'

describe('student ID format', () => {
  it('formats school prefix, year and padded sequence', () => {
    expect(formatStudentNumber(
      { prefix: 'GHC', includeYear: true, padding: 5 },
      2027,
      1,
    )).toBe('GHC-2027-00001')
  })

  it('supports a permanent sequence without a year segment', () => {
    expect(formatStudentNumber(
      { prefix: 'RENDO', includeYear: false, padding: 4 },
      2027,
      42,
    )).toBe('RENDO-0042')
  })

  it('rejects invalid prefixes and padding', () => {
    expect(validateStudentIdFormat({
      prefix: 'Green Hill!',
      includeYear: true,
      padding: 2,
    })).toEqual(['invalid_prefix', 'invalid_padding'])
  })

  it('rejects invalid year and sequence values', () => {
    const format = { prefix: 'GHC', includeYear: true, padding: 5 }
    expect(() => formatStudentNumber(format, 1800, 1)).toThrow('four-digit year')
    expect(() => formatStudentNumber(format, 2027, 0)).toThrow('positive safe integer')
  })
})
