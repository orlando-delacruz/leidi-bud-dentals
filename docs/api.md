# App actions and interfaces

The [feature contract](implementation/phase04-closures.md) defines actions and stable errors. Use SvelteKit form actions for app writes and read endpoints for current availability and limited schedule refreshes.

| Area | Actor and input | Result and common failures |
| --- | --- | --- |
| Availability | Patient or authorized staff supplies branch, service and local day | Open times only. Invalid selections return a field error. No open times is a normal result. |
| Booking request | Guest supplies time, contact details and a request key | Pending reference. A race or closure returns updated availability and an explanation. |
| Staff booking and calendar | Assigned staff or owner supplies scoped date or appointment details | Calendar or saved appointment state. Deny out-of-scope branch access. |
| Staff accounts and clinic settings | Owner supplies staff email, temporary password, assignments or branch and service rules | Account or settings result. Reject conflicting hours or incomplete data. |
| Closure and follow-up | Authorized staff supplies branch and date, then selects affected recipients and channels | Closure and affected visit list or per-recipient send status. Reject recipients outside the closure. |
| Message receipts | Approved provider supplies a verified event | Update one matching delivery record. Invalid signatures and repeated events leave delivery state safe. |
| Offline snapshot | Authorized staff supplies branch and date range | Dated schedule without patient identity. A stale or unauthorized request requires a fresh session. |

Use same-origin forms, server validation and branch authorization for every operation. Write actions return predictable field errors or stable error codes. Use 401 for required sign-in, 403 for denied scope, 409 for booking conflicts and duplicate request keys with changed content, 429 for throttled requests, and 503 for temporary dependency failures. Localize public labels from those codes. Sensitive responses are private and must not be cached.

<!-- docs-sync:start -->
## Generated project references

Refreshed by the local documentation sync. Update the business rule and linked specification requirement when clinic policy changes.

- [Project rulebook](../.specify/memory/constitution.md) · version 1.0.0 · revision 90c59dbaf988.
- [Approved feature specification](implementation/phase00-setup.md) · revision 1ed970a5da1c.
- Code inputs: 47 · revision 5dfcb35875e2.

- [`src/hooks.server.ts`](../src/hooks.server.ts)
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
- 35 more matching files included in the revision.

### Related approved rule text

- **FR-002** Guests MUST be able to request an available future time from today through 60 days ahead using branch local time. They MUST provide a name and at least one valid phone number or email address. The request starts pending, holds the time, and returns a reference. If still pending when the visit starts, it becomes expired and releases the time. Repeating the same submission MUST return the original result.
- **FR-003** Availability MUST respect service length, clinic-controlled start spacing and cleanup, opening hours, closures, active holds and the branch capacity rule. Booking and closure changes MUST remain consistent under concurrent requests.
- **FR-006** The owner MUST have access across branches. Other staff MUST be restricted to assigned branches for protected reads and writes.
- **FR-008** Authorized staff MUST be able to create confirmed staff appointments, confirm or decline pending requests, cancel future visits for patient or clinic reasons, and reschedule. Only the owner may move a visit across branches. Conflict on the new time MUST preserve the original reservation.
- **FR-010** Staff MUST be able to preview and send patient SMS or email for closures, reopenings, confirmations, declines, cancellations and reschedules, one channel at a time. Missing contacts and delivery results MUST be visible for each selected recipient and channel.
- **FR-013** Notices MUST survive a temporary failure. Staff MUST distinguish known failure, uncertain outcome and successful delivery, and confirmed successful sends MUST be excluded from retries.

<!-- docs-sync:end -->
