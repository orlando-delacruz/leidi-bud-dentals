# Phase 03: Calendar

Give Yenyen and assigned staff the tools to manage staff access and the clinic schedule.

## Work

- Let Yenyen create staff accounts, assign branches, and manage all branches. Require a password change before staff can view clinic records.
- Let staff create Confirmed appointments, confirm or decline public requests, cancel future visits for clinic or patient reasons, and reschedule.
- Let only Yenyen move visits across branches. Failed moves preserve the original booking.
- Let Yenyen set weekly hours and breaks, full-date schedule overrides, start spacing, cleanup, branch-specific service lengths, and public service visibility.
- Remove a date override to restore that date's weekly schedule. Block regular schedule changes that conflict with saved visits until staff resolve them.
- Refresh connected calendars and check access before refreshing saved schedules after reconnect.

## Complete when

Owner and branch-scoped staff flows pass, including conflicting edits and failed reschedules.

## Next

Continue to [Phase 04: Closures](phase04-closures.md).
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
