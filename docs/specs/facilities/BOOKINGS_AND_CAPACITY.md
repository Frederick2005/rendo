# Facilities and room bookings

**Status:** pure facility validation, booking interval/conflict checks and lifecycle rules implemented with unit tests. Persistent resources, approval authorization, concurrency locks and UI remain unimplemented.

## Rules

- Facilities belong to one school and have a positive capacity.
- Bookings identify requester, purpose, start/end timestamps and state.
- Approved bookings must not overlap for the same facility.
- Back-to-back bookings are valid.
- Booking intervals must be valid and end after they start.
- Booking transitions are constrained: requested → approved/rejected/cancelled; approved → cancelled.

## Production requirements

- Add facility inventory, room types/features, accessibility attributes, operating hours and maintenance/closure windows.
- Check booking permissions and capacity/required equipment server-side.
- Use transactional exclusion constraints or concurrency-safe locking to prevent simultaneous conflicting approvals.
- Preserve approval/rejection/cancellation reasons and actor history.
- Add recurring bookings, timetable integration, equipment reservations and facility maintenance.
- Provide calendar, list and print views with tenant-scoped filters.

Tests still required: concurrent approval race, maintenance-window collision, recurring schedule expansion, cross-school access and audit trail.