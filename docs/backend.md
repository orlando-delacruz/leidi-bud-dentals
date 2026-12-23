# Backend workflow

## Appointments and closures

The scheduling module calculates eligible times using branch hours, clinic timing, service length and closures. Both public and staff entry points call the same writer. On each write, the database rechecks current availability and commits the appointment change, audit event and any message intent together. Use a request key to make a repeated submission return its original result.

Keep pending appointments held until staff review. Confirmation retains the same hold. Decline or cancellation releases it. Rescheduling checks and moves the hold within one transaction. If the new time is unavailable, the original appointment stays booked. Recording a closure blocks any new booking for that day and records affected pending and confirmed appointments for follow-up.

## Accounts and permissions

Use Supabase Auth for identity, with server validation on each protected request. Yenyen creates a staff account with a temporary password and branch assignments. The app blocks protected reads and writes until the password change succeeds and the gate clears. If account setup partly fails, keep access denied and allow the owner to complete or retry setup. Record staff and branch changes without recording any password.

## Notices and retries

Store one intent per event, recipient and channel. Dispatch after commit and keep per-recipient status for staff. Accept verified provider receipts and preserve confirmed deliveries. A known failed delivery may be retried. If the provider may already have accepted the send, reconcile first so patients do not get a duplicate. A failure in Yenyen's own SMS stays visible to staff and does not produce another failure alert.

For closure messages, display the recipient count, channel and preview before sending. Recheck the selected recipients at confirmation. Keep manual Messenger follow-up as a staff-recorded action. Use fake delivery in the demo and isolate live provider credentials behind the approval gate.

<!-- docs-sync:start -->
## Generated project references

Refreshed by the local documentation sync. Update the business rule and linked specification requirement when clinic policy changes.

- [Project rulebook](../.specify/memory/constitution.md) · version 1.0.0 · revision 90c59dbaf988.
- [Approved feature specification](implementation/phase00-setup.md) · revision 1ed970a5da1c.
- Code inputs: 40 · revision 638c1e0c0919.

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
- 28 more matching files included in the revision.

### Related approved rule text

- **FR-005** Yenyen MUST be able to create staff accounts with a temporary password and branch assignments. Staff MUST replace that password before any protected clinic data or actions are available.
- **FR-008** Authorized staff MUST be able to create confirmed staff appointments, confirm or decline pending requests, cancel future visits for patient or clinic reasons, and reschedule. Only the owner may move a visit across branches. Conflict on the new time MUST preserve the original reservation.
- **FR-009** Assigned staff MUST be able to close their branch on the current or a future local date. The branch MUST stop accepting new bookings for that date and flag pending and confirmed visits that have not started without cancelling them. Only the owner may reopen a date.
- **FR-012** A new public request, cancellation, reschedule, closure or failed patient closure notice MUST create an SMS intent for Yenyen without patient-identifying content.
- **FR-013** Notices MUST survive a temporary failure. Staff MUST distinguish known failure, uncertain outcome and successful delivery, and confirmed successful sends MUST be excluded from retries.
- **FR-018** The system MUST record who made important staff, booking, closure and delivery changes without logging secrets, message bodies or contact details in technical logs.

<!-- docs-sync:end -->
