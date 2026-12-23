# Phase 05: Offline

Support limited viewing when a phone has no internet connection.

## Work

- Cache approved public pages and show a clear message when a page has not been saved.
- Save a dated, read-only staff schedule without patient names or contact details.
- Keep it until the next online access check. On reconnect, verify access and refresh it, or clear it when access has ended.
- Clear the saved schedule on sign-out or known loss of branch access. Require internet for booking changes, closures, and messages.

## Complete when

Approved pages and the limited schedule reopen offline on Android Chrome and iPhone Safari, and offline writes do not save.

## Next

Continue to [Phase 06: Demo](phase06-demo.md).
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
