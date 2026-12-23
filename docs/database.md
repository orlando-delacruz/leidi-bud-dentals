# Database design

Use a separate PostgreSQL database for v2. The [feature data model](implementation/phase01-foundation.md) owns exact fields, constraints, status values and task links.

```mermaid
erDiagram
    STAFF_PROFILE ||--o{ STAFF_BRANCH : assigned
    BRANCH ||--o{ STAFF_BRANCH : grants
    BRANCH ||--o{ BRANCH_HOURS : opens
    BRANCH ||--o{ BRANCH_SERVICE : offers
    SERVICE ||--o{ BRANCH_SERVICE : available_as
    BRANCH ||--o{ APPOINTMENT : hosts
    SERVICE ||--o{ APPOINTMENT : determines_length
    BRANCH ||--o{ CLOSURE : blocks
    APPOINTMENT ||--o{ CLOSURE_IMPACT : affected
    CLOSURE ||--o{ CLOSURE_IMPACT : includes
    CLOSURE_IMPACT o|--o{ NOTIFICATION : may_trigger
    STAFF_PROFILE o|--o{ AUDIT_EVENT : acts
```

## Integrity and access

- Use branch-local dates for staff calendars and closure dates. Save appointment instants with time zone awareness and snapshot the visit and cleanup length when holding a slot. A configuration change cannot move a booking.
- Store occupied intervals as start-inclusive and end-exclusive. Pending and confirmed records participate in an exclusion constraint on branch and occupied interval. Use a database transaction to check current hours, service availability and closures while writing the hold.
- Booking and closure writes lock the same branch and date keys before checking state. Reschedules lock both keys in sorted order. Configuration changes and booking checks coordinate through a clinic schedule lock so overlapping branch hours and races with updated timing cannot slip through.
- Separate patient details from public availability responses. Staff access is applied in server actions and database row access rules. Browser-facing live refresh publishes a scoped invalidation signal without patient details.
- The private demo can switch on a database boundary that limits the Data API to listed auth users. It stays off in local and live projects, which keep anonymous clinic reads and public booking.
- Use branch plus date lookups for calendar and closures. Index membership and foreign-key paths used in access checks. Verify actual query plans when realistic data is available.
- Use versioned migrations and fake seed data for tests. Before live use, perform an approved encrypted backup and restore it into an isolated environment. Check row counts, permissions, and booking invariants in the restored copy.

<!-- docs-sync:start -->
## Generated project references

Refreshed by the local documentation sync. Update the business rule and linked specification requirement when clinic policy changes.

- [Project rulebook](../.specify/memory/constitution.md) · version 1.0.0 · revision 90c59dbaf988.
- [Approved feature specification](implementation/phase00-setup.md) · revision 1ed970a5da1c.
- Code inputs: 34 · revision cb2d6e2c0cce.

- [`src/lib/server/auth.ts`](../src/lib/server/auth.ts)
- [`src/lib/server/bookings.ts`](../src/lib/server/bookings.ts)
- [`src/lib/server/calendar-events.ts`](../src/lib/server/calendar-events.ts)
- [`src/lib/server/calendar.ts`](../src/lib/server/calendar.ts)
- [`src/lib/server/closures.ts`](../src/lib/server/closures.ts)
- [`src/lib/server/config.ts`](../src/lib/server/config.ts)
- [`src/lib/server/configuration.ts`](../src/lib/server/configuration.ts)
- [`src/lib/server/delivery.ts`](../src/lib/server/delivery.ts)
- [`src/lib/server/env.ts`](../src/lib/server/env.ts)
- [`src/lib/server/public-clinic.ts`](../src/lib/server/public-clinic.ts)
- [`src/lib/server/schedule-snapshot.ts`](../src/lib/server/schedule-snapshot.ts)
- [`src/lib/server/scheduling.ts`](../src/lib/server/scheduling.ts)
- 22 more matching files included in the revision.

### Related approved rule text

- **FR-003** Availability MUST respect service length, clinic-controlled start spacing and cleanup, opening hours, closures, active holds and the branch capacity rule. Booking and closure changes MUST remain consistent under concurrent requests.
- **FR-004** The owner MUST be able to configure weekly and date-specific branch hours, breaks, services and online service availability, service lengths by branch, start spacing and cleanup. Date-specific hours replace the weekly schedule for that date, and removing them restores weekly hours. Schedule changes that conflict with saved visits MUST wait until staff resolve the conflicts. Branch hours MUST prevent simultaneous operations while Yenyen is the sole dentist.
- **FR-006** The owner MUST have access across branches. Other staff MUST be restricted to assigned branches for protected reads and writes.
- **FR-008** Authorized staff MUST be able to create confirmed staff appointments, confirm or decline pending requests, cancel future visits for patient or clinic reasons, and reschedule. Only the owner may move a visit across branches. Conflict on the new time MUST preserve the original reservation.
- **FR-009** Assigned staff MUST be able to close their branch on the current or a future local date. The branch MUST stop accepting new bookings for that date and flag pending and confirmed visits that have not started without cancelling them. Only the owner may reopen a date.
- **FR-018** The system MUST record who made important staff, booking, closure and delivery changes without logging secrets, message bodies or contact details in technical logs.

<!-- docs-sync:end -->
