// prettier-ignore
import { describe, expect, it } from 'vitest'
// prettier-ignore
import {
  canTransitionFacilityBooking,
  validateFacility,
  validateFacilityBooking,
  type Facility,
  type FacilityBooking,
} from '~/modules/facilities/bookings'

// prettier-ignore
const facility = (overrides: Partial<Facility> = {}): Facility => ({
  id: 'facility-1',
  schoolId: 'school-1',
  name: 'Science laboratory',
  capacity: 30,
  active: true,
  ...overrides,
})

// prettier-ignore
const booking = (overrides: Partial<FacilityBooking> = {}): FacilityBooking => ({
  id: 'booking-1',
  schoolId: 'school-1',
  facilityId: 'facility-1',
  bookedBy: 'teacher-1',
  purpose: 'Practical lesson',
  startAt: '2026-12-02T09:00:00.000Z',
  endAt: '2026-12-02T10:00:00.000Z',
  state: 'approved',
  ...overrides,
})

// prettier-ignore
describe('facility booking rules', () => {
  it('validates facility details and capacity', () => {
    expect(validateFacility(facility())).toEqual([])
    expect(validateFacility(facility({ capacity: 0 })).map((issue) => issue.code)).toContain('invalid_capacity')
  })

  it('accepts a booking without a time conflict', () => {
    expect(validateFacilityBooking(facility(), booking(), [])).toEqual([])
  })

  it('rejects overlapping approved bookings but permits back-to-back use', () => {
    const existing = booking()
    const conflict = booking({ id: 'booking-2', startAt: '2026-12-02T09:30:00.000Z' })
    expect(validateFacilityBooking(facility(), conflict, [existing]).map((issue) => issue.code)).toContain('booking_conflict')
    const backToBack = booking({ id: 'booking-3', startAt: '2026-12-02T10:00:00.000Z', endAt: '2026-12-02T11:00:00.000Z' })
    expect(validateFacilityBooking(facility(), backToBack, [existing])).toEqual([])
  })

  it('rejects invalid times, inactive facilities and cross-school bookings', () => {
    const issues = validateFacilityBooking(facility({ active: false }), booking({ schoolId: 'school-2', endAt: 'bad-date' }), [])
    expect(issues.map((issue) => issue.code)).toContain('cross_school_booking')
    expect(issues.map((issue) => issue.code)).toContain('inactive_facility')
    expect(issues.map((issue) => issue.code)).toContain('invalid_timestamp')
  })

  it('enforces booking lifecycle transitions', () => {
    expect(canTransitionFacilityBooking('requested', 'approved')).toBe(true)
    expect(canTransitionFacilityBooking('approved', 'cancelled')).toBe(true)
    expect(canTransitionFacilityBooking('rejected', 'approved')).toBe(false)
  })
})
