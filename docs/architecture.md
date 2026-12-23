# Architecture and engineering workflow

One SvelteKit app serves both audiences. Routes translate browser requests into calls to a small set of server operations. Public and staff booking share scheduling rules and the same database invariants.

```text
.specify/                        Spec Kit configuration and project rulebook
docs/                            Project guides
docs/implementation/            Feature plans, requirements and tasks
src/app.html                     Application HTML shell
src/hooks.server.ts              Session checks and private demo access
src/routes/(public)/             Localized public pages and booking forms
src/routes/(staff)/              Staff pages, actions and layouts
src/routes/api/                  Same-app JSON and provider endpoints
src/lib/components/              Shared buttons, controls, dialogs and feedback
src/lib/features/                Screen code for booking, calendar, closures and notices
src/lib/server/                  Access, booking, scheduling, closure and delivery rules
src/lib/styles/                  Base styles and shared design values
src/service-worker.ts            Allowlisted offline application resources
static/                          Public assets and app manifest
supabase/migrations/             Reviewed database changes
supabase/tests/                  Access and integrity checks for the database
tests/                           Unit, integration and browser scenarios
scripts/sync-docs.mjs            Documentation refresh, watcher and stale check
examples/                        Optional fake-data examples for generated references
```

- A route validates input and calls the owning server operation. It delegates booking, closure, account and message rules to that operation.
- Shared UI accepts data and emits interactions. It has no knowledge of database access, feature state, patient data sources or staff roles.
- Feature UI can import shared UI and its own files. Shared UI and public routes cannot import staff features. Use SvelteKit server-only imports for credentials and privileged operations.
- Keep screen markup in `.svelte`, TypeScript logic in `.ts`, and all CSS in separate files. Use CSS Modules for component styles and shared CSS variables for the design system.
- Test through the same interfaces used by screens. Use a fake delivery adapter for demo and failure tests. Keep future integrations behind the delivery interface when they are approved.

## Engineering workflow

| Work | Skill and evidence |
| --- | --- |
| Requirements and clinic rules | Use the installed Spec Kit skills and focused clarification. Record approved decisions in the feature specification. |
| Design and maintainability | Use codebase-design. Keep each module's interface small and document its inputs, guarantees and failures. |
| UI and usability | Use frontend-design. Check visual hierarchy, keyboard access, narrow screens and translation. |
| PostgreSQL | Use supabase-postgres-best-practices. Review the schema, indexes, access policies and concurrency checks together. |
| Implementation and testing | Use ponytail and test-driven-development where applicable. Start from an agreed test and keep changes focused. |
| Failures and review | Use systematic-debugging to identify the cause, agent-browser for browser workflows, and code-review and verification-before-completion for findings and fresh evidence. |

Read the relevant skill before applying it. Follow the [project rulebook](../.specify/memory/constitution.md) and the [feature plan](implementation/phase00-setup.md).

Refresh generated documentation references and review the owning guide when changing code
or approved rules. The [documentation index](README.md) lists the sync commands.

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
