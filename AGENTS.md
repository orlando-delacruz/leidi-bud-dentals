# Leidi Bud Dentals v2 agent instructions

## Sources of truth

- Read the [project constitution](.specify/memory/constitution.md), the relevant [approved clinic rules](docs/business-rules/br04-index.md), and the matching [implementation phase](docs/implementation/phase00-setup.md).
- Use the [documentation index](docs/README.md) to find the owning guide. When a rule changes with approval, update its source and the affected specification. The [implementation review](docs/review/implementation-review.md) is excluded from documentation sync and owned by its own writer.
- Treat v1 as a read-only reference. Ask when a clinic rule is missing or conflicts with another source.

## Make changes

- Analyze, plan, implement, test, review, fix, and report. Keep changes small and follow the existing SvelteKit, TypeScript, CSS, and Supabase conventions.
- Keep public and staff flows in one app. Keep styles in separate CSS files and private business logic in `src/lib/server`. Keep staff calendar code out of the public booking bundle.
- Validate writes on the server and enforce role and branch access. Preserve database protections for concurrent writes and retries.
- Keep patient details and secrets out of public responses, logs, and saved offline content. Use fake records and simulated delivery in local tests and the private demo. Preserve the English and Tagalog booking flows, keyboard access, and mobile use.
- Get approval before critical architecture, business-rule, financial, security, database, production, or project-default changes, dependency installations, and destructive operations. Follow the [release gates](docs/implementation/phase07-launch.md).

## Verify and report

- Use the [README checks](README.md#check-changes) and the [validation guide](docs/implementation/phase07-launch.md#validation-guide). Match the checks to the affected flows and use an isolated local test stack for database writes.
- Review at least the affected access rules, failure paths, and existing tests. Report checks that passed, failed, or could not run. Use plain language and link to the evidence.
