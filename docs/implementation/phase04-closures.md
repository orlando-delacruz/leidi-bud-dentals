# Phase 04: Closures

Handle closures and patient follow-up through one staff message flow.

## Work

- Let assigned staff close their branch today or on a future date. Block new bookings and flag pending or confirmed visits that have not started without cancelling them.
- Let only Yenyen reopen a date. Stop clearly unsent closure messages and check uncertain sends before follow-up.
- Offer reopening notices only to patients already told about the closure whose future visit remains booked at that branch on that date.
- Reuse one preview, send, result, and safe retry flow for closure, reopening, confirmation, decline, cancellation, and reschedule notices.
- Send one channel at a time by SMS or email. Default to the patient's booking language, or English for staff-created visits, and allow switching to the other approved language.
- Keep closure follow-up by Messenger manual. Keep patient-identifying details out of owner alerts.

## Complete when

Recipient selection, missing contacts, known failures, uncertain outcomes, and successful sends are handled without duplicate messages.

## Next

Continue to [Phase 05: Offline](phase05-offline.md).


## Application action contract

# Clinic booking app contract

The app uses server-validated same-origin forms and scoped GET requests. The browser never receives private credentials. For each write, return a result containing a stable operation reference or an error code with safe field details. Use existing operation references on equivalent retries.

| Entry point | Caller and input | Result |
| --- | --- | --- |
| GET `/api/availability` | Public outside the private-demo gate; branch, service and local date | List of selectable starts without contact data, or an empty list |
| POST `/book?/request` | Guest; branch, service, date, time, name, contact and request key | Pending reference, validation error or availability conflict |
| POST `/staff/login` and `/staff/password` | Staff credentials or authenticated temporary-password session | Staff session or password-change-required state |
| POST `/staff/team?/create` | Owner; email, temporary password, assignments and request key | Staff account reference, pending setup or safe validation error |
| POST `/staff/settings?/save` | Owner; branch, zone, services, hours and timing settings | Saved configuration or schedule conflict |
| GET `/api/calendar` | Staff; branch and date window | Scoped calendar or access failure |
| POST `/staff/appointments` named actions `create`, `confirm`, `decline`, `cancel`, `reschedule` | Authorized staff; appointment or new visit details and request key | Saved status or conflict. Reschedule does not release the old time on failure. |
| POST `/staff/closures?/close` and `?/send` | Staff; branch and day, or closure, selected affected visits, SMS/email choice, preview confirmation and request key | Closure and impacts, or per-recipient outcomes |
| POST `/staff/closures?/recordMessenger` and `?/retry` | Staff; affected visits or failed delivery reference and request key | Recorded manual contact, queued retry or reason for denial |
| GET `/api/schedule-snapshot` | Authorized staff; branch and date window | Safe dated snapshot or access failure |
| POST `/api/delivery/receipt` | Approved verified provider; event ID, message reference and status | Idempotent update. Invalid signature or unknown message cannot affect data. |

Public language is taken from the validated English/Tagalog preference for display. For a notice, persist the locale of the clinic-approved template shown in the preview. Owner alerts use their separately approved template. The clinic reviews the wording before live release.

Handle field validation, missing access, current-state conflicts, throttling and temporary dependency failure using the [API guide](../api.md). Protect private responses from caching. For live updates, authorize the branch channel and return only an invalidation signal. A separate read applies current authorization. The private demo gate covers pages, form actions and endpoints.

## Contract checks

Check valid requests and invalid inputs for each actor, current branch scope, temporary passwords, duplicate request keys, status conflicts, closure recipient selection and replayed provider receipts.
<!-- docs-sync:start -->
## Generated project references

Refreshed by the local documentation sync. Update the business rule and linked specification requirement when clinic policy changes.

- [Project rulebook](../../.specify/memory/constitution.md) · version 1.0.0 · revision 90c59dbaf988.
- [Approved feature specification](phase00-setup.md) · revision 1ed970a5da1c.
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
