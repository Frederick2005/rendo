// prettier-ignore
export type BoardingRoom = Readonly<{
  id: string
  schoolId: string
  houseId: string
  name: string
  capacity: number
  active: boolean
}>

// prettier-ignore
export type BedAllocation = Readonly<{
  id: string
  schoolId: string
  academicYearId: string
  learnerId: string
  roomId: string
  bedLabel: string
  startDate: string
  endDate?: string
  active: boolean
}>

// prettier-ignore
export type BoardingIssueCode =
  | 'missing_identifier'
  | 'invalid_capacity'
  | 'invalid_date'
  | 'invalid_date_range'
  | 'inactive_room'
  | 'cross_school_allocation'
  | 'unknown_room'
  | 'duplicate_bed'
  | 'duplicate_learner'
  | 'room_capacity_exceeded'
  | 'overlapping_learner_allocation'

// prettier-ignore
export type BoardingIssue = Readonly<{ code: BoardingIssueCode; message: string }>

// prettier-ignore
function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(value + 'T00:00:00.000Z')
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}

// prettier-ignore
function overlaps(a: BedAllocation, b: BedAllocation): boolean {
  const aEnd = a.endDate ?? '9999-12-31'
  const bEnd = b.endDate ?? '9999-12-31'
  return a.startDate <= bEnd && b.startDate <= aEnd
}

// prettier-ignore
export function validateBoardingRoom(room: BoardingRoom): BoardingIssue[] {
  const issues: BoardingIssue[] = []
  if (!room.id.trim() || !room.schoolId.trim() || !room.houseId.trim() || !room.name.trim()) {
    issues.push({ code: 'missing_identifier', message: 'Room requires school, house, room name and identifier.' })
  }
  if (!Number.isInteger(room.capacity) || room.capacity < 1) {
    issues.push({ code: 'invalid_capacity', message: 'Room capacity must be a positive whole number.' })
  }
  return issues
}

// prettier-ignore
export function validateBedAllocations(
  room: BoardingRoom,
  allocations: readonly BedAllocation[],
  allLearnerAllocations: readonly BedAllocation[] = allocations,
): BoardingIssue[] {
  const issues: BoardingIssue[] = []
  if (!room.active) issues.push({ code: 'inactive_room', message: 'Beds cannot be allocated in an inactive room.' })
  const active = allocations.filter((allocation) => allocation.active && allocation.roomId === room.id)
  const bedLabels = new Set<string>()
  const learnerIds = new Set<string>()

  for (const allocation of active) {
    if (!allocation.id.trim() || !allocation.learnerId.trim() || !allocation.academicYearId.trim() || !allocation.bedLabel.trim()) {
      issues.push({ code: 'missing_identifier', message: 'Bed allocation requires learner, year, bed label and identifier.' })
    }
    if (allocation.schoolId !== room.schoolId) issues.push({ code: 'cross_school_allocation', message: 'Room and learner allocation must belong to the same school.' })
    if (!validDate(allocation.startDate) || (allocation.endDate !== undefined && !validDate(allocation.endDate))) {
      issues.push({ code: 'invalid_date', message: 'Allocation dates must be valid calendar dates.' })
    } else if (allocation.endDate && allocation.endDate < allocation.startDate) {
      issues.push({ code: 'invalid_date_range', message: 'Allocation end date cannot precede its start date.' })
    }
    if (bedLabels.has(allocation.bedLabel)) issues.push({ code: 'duplicate_bed', message: 'A bed can have only one active occupant in the same room.' })
    if (learnerIds.has(allocation.learnerId)) issues.push({ code: 'duplicate_learner', message: 'A learner can occupy only one bed in this room at a time.' })
    bedLabels.add(allocation.bedLabel)
    learnerIds.add(allocation.learnerId)

    const otherActive = allLearnerAllocations.filter((other) =>
      other.active && other.learnerId === allocation.learnerId && other.id !== allocation.id,
    )
    if (otherActive.some((other) => overlaps(allocation, other))) {
      issues.push({ code: 'overlapping_learner_allocation', message: 'Learner already has an overlapping active boarding allocation.' })
    }
  }

  if (active.length > room.capacity) issues.push({ code: 'room_capacity_exceeded', message: 'Active bed allocations exceed room capacity.' })
  return issues
}
