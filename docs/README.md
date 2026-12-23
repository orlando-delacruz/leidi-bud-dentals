# Leidi Bud Dentals v2 documentation

Start with the [project rulebook](../.specify/memory/constitution.md), the [clinic business rules](business-rules/br01-booking.md), and [Phase 00: Setup](implementation/phase00-setup.md). Follow the numbered [implementation phases](implementation/phase00-setup.md) in order.

| Guide | What it owns |
| --- | --- |
| [Architecture](architecture.md) | Folder map, dependency rules and engineering workflows |
| [Technology stack](techstack.md) | Tools, environments, limits and release approvals |
| [Frontend](frontend.md) | Screen code, shared UI and loading strategy |
| [Database](database.md) | Shared data rules, access and recovery |
| [API](api.md) | App actions and error conventions |
| [Backend](backend.md) | Booking, account and message processing |
| [UI](ui.md) | Visual identity, styles and screen states |
| [UX](ux.md) | Patient and staff journeys, language and offline behavior |
| [System design](system-design.md) | Service connections, failure handling and operations |

V2 is a fresh application with no patient appointments, a separate Supabase Free project and a private Vercel Hobby evaluation. The project owner reported Vercel permission for private developer-client testing. Retain that confirmation with release approvals. V1 remains a read-only reference during handover and is shut down before v2 accepts public bookings.

Update the owning business rule when an approved clinic decision changes. Link to it from the feature spec and guides instead of copying the rule into several places. The clinic owns production branch details, opening hours, services, timing values, brand review, approved wording and launch sign-off.

## Keep the documentation in sync

Run these commands from the v2 project folder using the installed Node.js runtime:

| Command | When to use it |
| --- | --- |
| `node scripts/sync-docs.mjs --watch` | Keep a terminal open during development. The watcher refreshes the generated sections as files change. Stop it with Ctrl+C. |
| `node scripts/sync-docs.mjs` | Refresh all project and feature documents once. Run after pulling or changing approved rules. |
| `node scripts/sync-docs.mjs --check` | Check for stale generated sections without editing files. Use during review. |

The generated section in each document shows relevant code inputs and the current project
rulebook revision. Some guides also display selected rules from the active specification.
Update the owning business rule and the feature specification's testable requirement after a clinic rule is approved. The sync copies the specification's requirement wording into related guides. If a code change alters what a flow does, update the written walkthrough, design or contract in the same change.

Keep example files in `examples/<guide-name>/`, such as `examples/backend/booking.ts`, or
in `examples/shared/` for examples that belong in every guide. Use fake appointment
details and omit passwords and secrets. The sync shows the example content directly in the
generated section. Edit the source example to update the displayed version.

<!-- docs-sync:start -->
## Generated project references

Refreshed by the local documentation sync. Update the business rule and linked specification requirement when clinic policy changes.

- [Project rulebook](../.specify/memory/constitution.md) · version 1.0.0 · revision 90c59dbaf988.
- [Approved feature specification](implementation/phase00-setup.md) · revision 1ed970a5da1c.
- Code inputs: 279 · revision f85548d625e8.

- [`.env.example`](../.env.example)
- [`AGENTS.md`](../AGENTS.md)
- [`package-lock.json`](../package-lock.json)
- [`package.json`](../package.json)
- [`src/app.d.ts`](../src/app.d.ts)
- [`src/app.html`](../src/app.html)
- [`src/env.ts`](../src/env.ts)
- [`src/hooks.server.ts`](../src/hooks.server.ts)
- [`src/lib/components/Field.module.css`](../src/lib/components/Field.module.css)
- [`src/lib/components/Field.svelte`](../src/lib/components/Field.svelte)
- [`src/lib/components/accordion.ts`](../src/lib/components/accordion.ts)
- [`src/lib/features/booking/Booking.module.css`](../src/lib/features/booking/Booking.module.css)
- 267 more matching files included in the revision.

<!-- docs-sync:end -->
