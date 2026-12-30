// prettier-ignore
export type TransportRoute = Readonly<{
  id: string
  schoolId: string
  academicYearId: string
  name: string
  vehicleId: string
  driverId: string
  capacity: number
  active: boolean
}>

// prettier-ignore
export type RouteStop = Readonly<{
  id: string
  routeId: string
  sequence: number
  name: string
  pickupTime?: string
}>

// prettier-ignore
export type LearnerRouteAllocation = Readonly<{
  id: string
  schoolId: string
  academicYearId: string
  learnerId: string
  routeId: string
  pickupStopId: string
  dropoffStopId: string
  active: boolean
}>

// prettier-ignore
export type TransportIssueCode =
  | 'missing_identifier'
  | 'invalid_capacity'
  | 'inactive_route'
  | 'duplicate_stop'
  | 'invalid_stop_sequence'
  | 'invalid_pickup_time'
  | 'wrong_route_stop'
  | 'invalid_stop_order'
  | 'duplicate_learner_allocation'
  | 'cross_school_allocation'
  | 'cross_year_allocation'
  | 'route_capacity_exceeded'

// prettier-ignore
export type TransportIssue = Readonly<{ code: TransportIssueCode; message: string }>

// prettier-ignore
export function validateTransportRoute(route: TransportRoute): TransportIssue[] {
  const issues: TransportIssue[] = []
  if (!route.id.trim() || !route.schoolId.trim() || !route.academicYearId.trim() ||
    !route.name.trim() || !route.vehicleId.trim() || !route.driverId.trim()) {
    issues.push({ code: 'missing_identifier', message: 'Route requires school, year, vehicle, driver and route identifiers.' })
  }
  if (!Number.isInteger(route.capacity) || route.capacity < 1) {
    issues.push({ code: 'invalid_capacity', message: 'Vehicle route capacity must be a positive whole number.' })
  }
  return issues
}

// prettier-ignore
export function validateRouteStops(route: TransportRoute, stops: readonly RouteStop[]): TransportIssue[] {
  const issues: TransportIssue[] = []
  const ids = new Set<string>()
  const sequences = new Set<number>()
  for (const stop of stops) {
    if (!stop.id.trim() || !stop.name.trim() || stop.routeId !== route.id) {
      issues.push({ code: 'wrong_route_stop', message: 'Every stop must have an ID/name and belong to this route.' })
    }
    if (ids.has(stop.id)) issues.push({ code: 'duplicate_stop', message: 'Stop IDs must be unique within a route.' })
    if (!Number.isInteger(stop.sequence) || stop.sequence < 1 || sequences.has(stop.sequence)) {
      issues.push({ code: 'invalid_stop_sequence', message: 'Stop sequence numbers must be unique positive integers.' })
    }
    if (stop.pickupTime && !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(stop.pickupTime)) {
      issues.push({ code: 'invalid_pickup_time', message: 'Pickup time must use 24-hour HH:MM format.' })
    }
    ids.add(stop.id)
    sequences.add(stop.sequence)
  }
  return issues
}

// prettier-ignore
export function validateLearnerAllocations(
  route: TransportRoute,
  stops: readonly RouteStop[],
  allocations: readonly LearnerRouteAllocation[],
): TransportIssue[] {
  const issues: TransportIssue[] = []
  if (!route.active) issues.push({ code: 'inactive_route', message: 'Learners cannot be allocated to an inactive route.' })
  const stopById = new Map(stops.map((stop) => [stop.id, stop]))
  const learners = new Set<string>()
  const activeAllocations = allocations.filter((allocation) => allocation.active && allocation.routeId === route.id)

  for (const allocation of activeAllocations) {
    if (allocation.schoolId !== route.schoolId) {
      issues.push({ code: 'cross_school_allocation', message: 'Learner and route must belong to the same school.' })
    }
    if (allocation.academicYearId !== route.academicYearId) {
      issues.push({ code: 'cross_year_allocation', message: 'Learner allocation must use the route academic year.' })
    }
    if (learners.has(allocation.learnerId)) {
      issues.push({ code: 'duplicate_learner_allocation', message: 'A learner can have only one active allocation on this route.' })
    }
    learners.add(allocation.learnerId)

    const pickup = stopById.get(allocation.pickupStopId)
    const dropoff = stopById.get(allocation.dropoffStopId)
    if (!pickup || !dropoff || pickup.routeId !== route.id || dropoff.routeId !== route.id) {
      issues.push({ code: 'wrong_route_stop', message: 'Pickup and drop-off stops must belong to the allocated route.' })
    } else if (pickup.sequence >= dropoff.sequence) {
      issues.push({ code: 'invalid_stop_order', message: 'Pickup stop must occur before the drop-off stop.' })
    }
  }

  if (activeAllocations.length > route.capacity) {
    issues.push({ code: 'route_capacity_exceeded', message: 'Active learner allocations exceed the vehicle capacity.' })
  }
  return issues
}
