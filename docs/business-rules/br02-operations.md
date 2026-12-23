# Clinic operations

## Staff access

- Yenyen manages staff accounts and has access across branches.
- Staff can access only assigned branches. They must replace their temporary password before viewing clinic records or taking staff actions.

## Closures and patient messages

- Assigned staff can close their branch for today or a future local date. A closure blocks new bookings and flags pending or confirmed visits that have not started. It does not cancel those visits.
- Only Yenyen may reopen a date. Reopening stops closure messages that are clearly unsent. Staff must check uncertain sends before following up.
- After reopening, offer a message only to patients already told about the closure whose future visit remains booked at that branch on that date.
- Staff can preview and send SMS or email for closures, reopenings, confirmations, declines, cancellations, and reschedules. Send one channel at a time.
- Start with the patient's booking language, or English for a staff-created visit. Staff can switch between clinic-approved English and Tagalog before sending.
- Keep manual Messenger follow-up for closures. Show missing contact details and each delivery result. Retry known failures safely and never resend a confirmed successful message.
- Owner SMS alerts contain no patient-identifying details. A failed owner alert does not create another owner alert.

## Language and offline use

- The public site provides clinic-reviewed English and Tagalog wording. Switching language keeps valid booking form entries.
- Offline access provides approved saved public pages and a dated, read-only staff schedule without patient names or contact details.
- Keep the saved schedule until the next online access check. On reconnect, check access and refresh the schedule, or clear it if the session or branch access is no longer valid.
- Clear the saved staff schedule on sign-out or known loss of access. Booking changes, closures, and sending require an internet connection.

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
