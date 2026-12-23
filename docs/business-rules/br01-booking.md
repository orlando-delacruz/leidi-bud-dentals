# Booking and schedules

## Patient and staff bookings

- Online patients can request an available future time from today through 60 days ahead, using the selected branch's local time.
- A patient gives a name and at least one valid phone number or email address.
- Online requests start Pending, hold their time, and return a reference. If no staff member has acted when the visit starts, show the request as Expired in calendar history and release its time.
- A staff-created visit starts Confirmed. Confirmation keeps the hold. Declining or cancelling releases it.
- Assigned staff may cancel a future visit for a patient or clinic reason, including within 24 hours of its start.
- A failed reschedule keeps the original time. Only Yenyen may move a visit to another branch.
- V2 covers scheduling and appointment communication. Attendance, treatment and billing remain with the clinic.
- The public site shows a price guide for each treatment, as one price or a range, or says to ask the clinic. It is not a quote: the dentist confirms the final price. (Approved 2026-12-23.)
- A patient may ask for a service that is not listed, or ask a question, by writing up to 300 characters. Only staff of that branch see it.
- The database holds the branch details, clinic contacts and treatment list that the public pages show.

## Branch calendars

- Yenyen configures weekly hours, breaks, start spacing, cleanup time, and service length for each branch.
- A date-specific schedule replaces that date's full weekly schedule, including its breaks. Removing the date-specific schedule restores weekly hours.
- Yenyen chooses which services are available for online booking at each branch.
- A branch can host one visit at a time. The service and cleanup must fit within the branch's open hours.
- Branch hours cannot overlap while Yenyen is the sole dentist. She leaves enough time between branches for travel.
- If a regular schedule or service change conflicts with a saved visit, show the affected visit and require staff to resolve it before saving the change.
- Yenyen approves both branches' actual settings before public booking opens. The old v1 values are references for her review.

<!-- docs-sync:start -->
## Generated project references

Refreshed by the local documentation sync. Update the business rule and linked specification requirement when clinic policy changes.

- [Project rulebook](../../.specify/memory/constitution.md) · version 1.0.0 · revision 90c59dbaf988.
- [Approved feature specification](../implementation/phase00-setup.md) · revision 1ed970a5da1c.
- Code inputs: 279 · revision f85548d625e8.

- [`.env.example`](../../.env.example)
- [`AGENTS.md`](../../AGENTS.md)
- [`package-lock.json`](../../package-lock.json)
- [`package.json`](../../package.json)
- [`src/app.d.ts`](../../src/app.d.ts)
- [`src/app.html`](../../src/app.html)
- [`src/env.ts`](../../src/env.ts)
- [`src/hooks.server.ts`](../../src/hooks.server.ts)
- [`src/lib/components/Field.module.css`](../../src/lib/components/Field.module.css)
- [`src/lib/components/Field.svelte`](../../src/lib/components/Field.svelte)
- [`src/lib/components/accordion.ts`](../../src/lib/components/accordion.ts)
- [`src/lib/features/booking/Booking.module.css`](../../src/lib/features/booking/Booking.module.css)
- 267 more matching files included in the revision.

<!-- docs-sync:end -->
