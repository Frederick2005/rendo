# Boarding rooms and bed allocations

**Status:** pure room capacity, bed uniqueness, date-range and overlapping learner allocation validation implemented with unit tests. Persistent room inventory, roll calls and boarding workflows remain unimplemented.

## Rules

- Rooms belong to a school and house and have a positive whole-number capacity.
- Active allocations identify learner, academic year, room, bed label and effective date range.
- A bed cannot have multiple active occupants in the same room.
- A learner cannot have overlapping active allocations, including across rooms.
- Room occupancy cannot exceed configured capacity.

## Production requirements

- Add houses, dormitories, rooms, beds, house staff, occupancy and dated room/bed allocation history.
- Define school policy for any eligibility or room assignment restrictions explicitly; do not hard-code assumptions based on sensitive personal attributes.
- Add boarding check-in/out, roll calls, leave passes, visitor controls, incident reports, meals and maintenance.
- Require reasoned approvals for allocation changes and retain historical assignments.
- Restrict boarding and emergency contact information to authorized staff and linked guardians.
- Provide offline roll-call workflows with conflict-safe synchronization.

Tests still required: concurrent bed booking, room capacity race, allocation date boundary, transfer between rooms, check-in/out reconciliation, cross-tenant access and audit.