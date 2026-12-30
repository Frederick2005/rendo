# School transport routes and learner allocations

**Status:** pure route, stop, capacity and learner allocation validation implemented with unit tests. Persistent routes, trip registers, staff verification and operational safety workflows remain unimplemented.

## Rules

- Routes are school- and academic-year-scoped and identify a vehicle, driver and positive capacity.
- Stops belong to one route, have unique IDs and ordered positive sequence numbers.
- Pickup times use 24-hour local HH:MM.
- Active learner allocations must belong to the same school and academic year as the route.
- Pickup must precede drop-off; both stops must belong to the route.
- Active allocations cannot exceed vehicle capacity.

## Production requirements

- Add vehicle registration, inspections, insurance/permit dates, maintenance and capacity evidence.
- Verify driver/conductor staff assignment and qualifications before a trip.
- Enforce one active learner route allocation per school/year across all routes, not merely within a single route validator call.
- Add dated pickup/drop-off consent, authorized pickup contacts, trip attendance, missed pickup, incident and emergency workflows.
- Keep live location optional, minimized, access-controlled and short-retention; do not expose child location to unrelated users.
- Parent views must be scoped to verified guardian relationships.
- Provide offline trip registers and reconciliation when connectivity returns.

Tests still required: concurrent capacity reservations, cross-route duplicate allocation, vehicle/driver availability, trip attendance reconciliation, guardian authorization, route changes and incident audit.