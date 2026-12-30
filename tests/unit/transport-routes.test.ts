// prettier-ignore
import { describe, expect, it } from 'vitest'
// prettier-ignore
import {
  validateLearnerAllocations,
  validateRouteStops,
  validateTransportRoute,
  type LearnerRouteAllocation,
  type RouteStop,
  type TransportRoute,
} from '~/modules/transport/routes'

// prettier-ignore
const route = (overrides: Partial<TransportRoute> = {}): TransportRoute => ({
  id: 'route-1',
  schoolId: 'school-1',
  academicYearId: 'year-1',
  name: 'Northern route',
  vehicleId: 'bus-1',
  driverId: 'driver-1',
  capacity: 2,
  active: true,
  ...overrides,
})

// prettier-ignore
const stops: RouteStop[] = [
  { id: 'stop-1', routeId: 'route-1', sequence: 1, name: 'School gate', pickupTime: '07:00' },
  { id: 'stop-2', routeId: 'route-1', sequence: 2, name: 'Market junction', pickupTime: '07:15' },
  { id: 'stop-3', routeId: 'route-1', sequence: 3, name: 'Hill road', pickupTime: '07:25' },
]

// prettier-ignore
const allocation = (overrides: Partial<LearnerRouteAllocation> = {}): LearnerRouteAllocation => ({
  id: 'allocation-1',
  schoolId: 'school-1',
  academicYearId: 'year-1',
  learnerId: 'learner-1',
  routeId: 'route-1',
  pickupStopId: 'stop-2',
  dropoffStopId: 'stop-3',
  active: true,
  ...overrides,
})

// prettier-ignore
describe('school transport routes', () => {
  it('validates required route fields and capacity', () => {
    expect(validateTransportRoute(route())).toEqual([])
    expect(validateTransportRoute(route({ capacity: 0 })).map((issue) => issue.code)).toContain('invalid_capacity')
  })

  it('validates unique ordered stops and pickup times', () => {
    expect(validateRouteStops(route(), stops)).toEqual([])
    const issues = validateRouteStops(route(), [
      ...stops,
      { id: 'stop-1', routeId: 'route-1', sequence: 2, name: 'Duplicate', pickupTime: '25:00' },
    ])
    expect(issues.map((issue) => issue.code)).toContain('duplicate_stop')
    expect(issues.map((issue) => issue.code)).toContain('invalid_stop_sequence')
    expect(issues.map((issue) => issue.code)).toContain('invalid_pickup_time')
  })

  it('accepts allocations with ordered stops and available capacity', () => {
    expect(validateLearnerAllocations(route(), stops, [allocation()])).toEqual([])
  })

  it('rejects inactive route allocations and capacity overflow', () => {
    const issues = validateLearnerAllocations(route({ active: false, capacity: 1 }), stops, [
      allocation(),
      allocation({ id: 'allocation-2', learnerId: 'learner-2' }),
    ])
    expect(issues.map((issue) => issue.code)).toContain('inactive_route')
    expect(issues.map((issue) => issue.code)).toContain('route_capacity_exceeded')
  })

  it('rejects duplicate learners, cross-school and cross-year assignments', () => {
    const issues = validateLearnerAllocations(route(), stops, [
      allocation(),
      allocation({ id: 'allocation-2', schoolId: 'school-2', academicYearId: 'year-2' }),
    ])
    expect(issues.map((issue) => issue.code)).toContain('duplicate_learner_allocation')
    expect(issues.map((issue) => issue.code)).toContain('cross_school_allocation')
    expect(issues.map((issue) => issue.code)).toContain('cross_year_allocation')
  })

  it('requires pickup before drop-off and stops from the selected route', () => {
    const issues = validateLearnerAllocations(route(), stops, [
      allocation({ pickupStopId: 'stop-3', dropoffStopId: 'stop-1' }),
      allocation({ id: 'allocation-2', learnerId: 'learner-2', pickupStopId: 'unknown' }),
    ])
    expect(issues.map((issue) => issue.code)).toContain('invalid_stop_order')
    expect(issues.map((issue) => issue.code)).toContain('wrong_route_stop')
  })
})
