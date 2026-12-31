// prettier-ignore
import { describe, expect, it } from 'vitest'
// prettier-ignore
import {
  validateBedAllocations,
  validateBoardingRoom,
  type BedAllocation,
  type BoardingRoom,
} from '~/modules/boarding/allocations'

// prettier-ignore
const room = (overrides: Partial<BoardingRoom> = {}): BoardingRoom => ({
  id: 'room-1',
  schoolId: 'school-1',
  houseId: 'house-1',
  name: 'Dorm A',
  capacity: 2,
  active: true,
  ...overrides,
})

// prettier-ignore
const allocation = (overrides: Partial<BedAllocation> = {}): BedAllocation => ({
  id: 'bed-allocation-1',
  schoolId: 'school-1',
  academicYearId: 'year-1',
  learnerId: 'learner-1',
  roomId: 'room-1',
  bedLabel: 'A1',
  startDate: '2026-01-10',
  active: true,
  ...overrides,
})

// prettier-ignore
describe('boarding room and bed allocations', () => {
  it('validates room identifiers and capacity', () => {
    expect(validateBoardingRoom(room())).toEqual([])
    expect(validateBoardingRoom(room({ capacity: 0 })).map((issue) => issue.code)).toContain('invalid_capacity')
  })

  it('accepts a valid bed allocation', () => {
    expect(validateBedAllocations(room(), [allocation()])).toEqual([])
  })

  it('rejects duplicate beds and learners in the same room', () => {
    const issues = validateBedAllocations(room(), [
      allocation(),
      allocation({ id: 'bed-allocation-2', learnerId: 'learner-2' }),
    ])
    expect(issues.map((issue) => issue.code)).toContain('duplicate_bed')
  })

  it('rejects capacity overflow and inactive rooms', () => {
    const issues = validateBedAllocations(room({ capacity: 1, active: false }), [
      allocation(),
      allocation({ id: 'bed-allocation-2', learnerId: 'learner-2', bedLabel: 'A2' }),
    ])
    expect(issues.map((issue) => issue.code)).toContain('inactive_room')
    expect(issues.map((issue) => issue.code)).toContain('room_capacity_exceeded')
  })

  it('rejects cross-school and invalid date allocations', () => {
    const issues = validateBedAllocations(room(), [
      allocation({ schoolId: 'school-2', startDate: 'not-a-date' }),
    ])
    expect(issues.map((issue) => issue.code)).toContain('cross_school_allocation')
    expect(issues.map((issue) => issue.code)).toContain('invalid_date')
  })

  it('rejects overlapping learner allocations across rooms', () => {
    const otherRoomAllocation = allocation({
      id: 'bed-allocation-old',
      roomId: 'room-2',
      bedLabel: 'B1',
      startDate: '2026-01-01',
      endDate: '2026-01-20',
    })
    const issues = validateBedAllocations(room(), [allocation()], [allocation(), otherRoomAllocation])
    expect(issues.map((issue) => issue.code)).toContain('overlapping_learner_allocation')
  })

  it('allows a new allocation after the previous allocation ends', () => {
    const previous = allocation({
      id: 'bed-allocation-old',
      roomId: 'room-2',
      bedLabel: 'B1',
      startDate: '2026-01-01',
      endDate: '2026-01-09',
    })
    expect(validateBedAllocations(room(), [allocation()], [allocation(), previous])).toEqual([])
  })
})
