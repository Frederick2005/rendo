// prettier-ignore
export type Facility = Readonly<{
  id: string
  schoolId: string
  name: string
  capacity: number
  active: boolean
}>

// prettier-ignore
export type FacilityBooking = Readonly<{
  id: string
  schoolId: string
  facilityId: string
  bookedBy: string
  purpose: string
  startAt: string
  endAt: string
  state: 'requested' | 'approved' | 'rejected' | 'cancelled'
}>

// prettier-ignore
export type FacilityIssueCode =
  | 'missing_identifier'
  | 'invalid_capacity'
  | 'invalid_timestamp'
  | 'invalid_interval'
  | 'inactive_facility'
  | 'cross_school_booking'
  | 'wrong_facility'
  | 'booking_conflict'
  | 'empty_purpose'
  | 'invalid_transition'

// prettier-ignore
export type FacilityIssue = Readonly<{ code: FacilityIssueCode; message: string }>

// prettier-ignore
function validIso(value: string): boolean {
  if (!value.trim()) return false
  const date = new Date(value)
  return Number.isFinite(date.getTime()) && date.toISOString() === value
}

// prettier-ignore
function overlaps(a: FacilityBooking, b: FacilityBooking): boolean {
  return Date.parse(a.startAt) < Date.parse(b.endAt) && Date.parse(b.startAt) < Date.parse(a.endAt)
}

// prettier-ignore
export function validateFacility(facility: Facility): FacilityIssue[] {
  const issues: FacilityIssue[] = []
  if (!facility.id.trim() || !facility.schoolId.trim() || !facility.name.trim()) {
    issues.push({ code: 'missing_identifier', message: 'Facility requires school, name and identifier.' })
  }
  if (!Number.isInteger(facility.capacity) || facility.capacity < 1) {
    issues.push({ code: 'invalid_capacity', message: 'Facility capacity must be a positive whole number.' })
  }
  return issues
}

// prettier-ignore
export function validateFacilityBooking(
  facility: Facility,
  booking: FacilityBooking,
  otherBookings: readonly FacilityBooking[],
): FacilityIssue[] {
  const issues: FacilityIssue[] = []
  if (!booking.id.trim() || !booking.bookedBy.trim() || !booking.schoolId.trim()) {
    issues.push({ code: 'missing_identifier', message: 'Booking requires an ID, school and requester.' })
  }
  if (!booking.purpose.trim()) issues.push({ code: 'empty_purpose', message: 'Booking purpose is required.' })
  if (booking.schoolId !== facility.schoolId) issues.push({ code: 'cross_school_booking', message: 'Facility and booking must belong to the same school.' })
  if (booking.facilityId !== facility.id) issues.push({ code: 'wrong_facility', message: 'Booking references a different facility.' })
  if (!facility.active) issues.push({ code: 'inactive_facility', message: 'Inactive facilities cannot be booked.' })
  if (!validIso(booking.startAt) || !validIso(booking.endAt)) {
    issues.push({ code: 'invalid_timestamp', message: 'Booking times must be valid ISO-8601 timestamps.' })
  } else if (Date.parse(booking.endAt) <= Date.parse(booking.startAt)) {
    issues.push({ code: 'invalid_interval', message: 'Booking must end after it starts.' })
  }

  if (booking.state === 'approved' && validIso(booking.startAt) && validIso(booking.endAt) &&
    otherBookings.some((other) => other.id !== booking.id && other.state === 'approved' &&
      other.facilityId === facility.id && overlaps(booking, other))) {
    issues.push({ code: 'booking_conflict', message: 'Facility already has an approved booking during this interval.' })
  }
  return issues
}

// prettier-ignore
export function canTransitionFacilityBooking(
  from: FacilityBooking['state'],
  to: FacilityBooking['state'],
): boolean {
  const allowed: Record<FacilityBooking['state'], readonly FacilityBooking['state'][]> = {
    requested: ['approved', 'rejected', 'cancelled'],
    approved: ['cancelled'],
    rejected: [],
    cancelled: [],
  }
  return allowed[from].includes(to)
}
