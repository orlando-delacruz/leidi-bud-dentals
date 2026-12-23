# Technology stack

| Area | Planned choice | Reason |
| --- | --- | --- |
| Web and server | SvelteKit, Svelte, TypeScript, Vite and the Vercel adapter | One deployable app with browser screens and server actions |
| UI | Semantic HTML in Svelte, separate CSS and CSS Modules | Shared styling with clear ownership |
| Data | Supabase PostgreSQL, SQL migrations and generated database types | Database-enforced booking rules and repeatable schema changes |
| Staff identity and live refresh | Supabase Auth, SSR client and Realtime | Staff sessions at the server and branch-scoped change updates |
| Install and offline | Web manifest, service worker and a small browser database for the limited schedule | Home-screen install and read-only access to approved saved information |
| Validation | Svelte check, ESLint, Prettier, Vitest, Supabase CLI with pgTAP, and Playwright | Type and style checks, rules tests, database tests and browser journeys |
| Package setup | npm and a supported Node.js LTS version compatible with Vercel | Pin approved versions and commit the lockfile during app setup |
| Demo | Vercel Hobby with a separate Supabase Free project and simulated messages | Private developer-client testing with fake records |

## Configuration and approvals

- Use separate local, demo and live settings. Browser settings contain only the public project URL and publishable key. Auth administration, server database access and provider credentials stay in server-only environment variables. Document each variable and environment without publishing actual values.
- Supabase Free lists 500 MB database storage and can pause for low activity over a week. Verify availability and usage before the demo. Plan a backup and prove recovery before live use. Automated provider backups and paid upgrades need separate approval. [Supabase pricing](https://supabase.com/pricing) · [Pausing](https://supabase.com/docs/guides/platform/free-project-pausing) · [Backup guidance](https://supabase.com/docs/guides/platform/backups)
- Keep Hobby use within the reported private testing permission, with test accounts and fake data. Verify authorized access on the production alias and generated URLs. Record the owner’s decision on live hosting, privacy terms, and spend before releasing. [Vercel protection](https://vercel.com/docs/deployment-protection)
- Start with a fake delivery adapter. Select email and SMS providers, sending identities, delivery terms, and the live job runner only after separate approval. Meter usage and allow the clinic to keep booking operations available even when messaging is unavailable.

<!-- docs-sync:start -->
## Generated project references

Refreshed by the local documentation sync. Update the business rule and linked specification requirement when clinic policy changes.

- [Project rulebook](../.specify/memory/constitution.md) · version 1.0.0 · revision 90c59dbaf988.
- [Approved feature specification](implementation/phase00-setup.md) · revision 1ed970a5da1c.
- Code inputs: 5 · revision 5ce13b8051e6.

- [`package-lock.json`](../package-lock.json)
- [`package.json`](../package.json)
- [`supabase/config.toml`](../supabase/config.toml)
- [`tsconfig.json`](../tsconfig.json)
- [`vite.config.ts`](../vite.config.ts)

<!-- docs-sync:end -->
