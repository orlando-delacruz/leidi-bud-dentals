# Phase 02: Booking

Deliver the public clinic information and online booking journey in English and Tagalog.

## Work

- Show only services Yenyen has enabled for online booking at that branch.
- Offer available future times from today through 60 days ahead in branch local time.
- Require a patient name and at least one valid phone number or email address.
- Save each public request as Pending with a held time and reference. Show it as Expired and release the time if staff have not acted by its start time.
- Preserve valid form details when the patient changes language or needs to choose another time.

## Complete when

Concurrent requests for the same time yield one booking, and the full flow works in both languages.

## Next

Continue to [Phase 03: Calendar](phase03-calendar.md).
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
