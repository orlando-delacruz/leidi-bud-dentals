# Phase 06: Demo

Prepare and verify the private evaluation with fake clinic data.

## Work

- Restrict demo pages and actions to Yenyen and the developer across all reachable deployment addresses.
- Enable the demo database boundary so the Supabase Data API accepts only the two listed accounts, not just the web pages.
- Use an independent environment, fake appointments, and simulated delivery. Do not copy patient records from v1.
- Verify signed-out and uninvited users cannot see or change demo records.
- Walk through public booking, calendar management, closures, message retries, and offline viewing.

## Complete when

Both authorized testers can complete the demo and no live patient messages can be sent.

## Production protection check

Before sharing the private demo, configure Vercel **All Deployments** protection and confirm:

- only the developer and Yenyen have access to the deployment;
- signed-out visitors and uninvited signed-in accounts are denied on the production URL,
  preview aliases and generated deployment URLs;
- both authorized testers can complete a simulated booking and closure;
- messaging remains simulated and no live provider credentials or spending are used.

Keep the reported Vercel permission and the two-account check with the release evidence.

## Database boundary

The Vercel gate and the app allowlist do not protect the Supabase Data API by
themselves. Before sharing the demo, enable the database boundary from
`supabase/migrations/0009_demo_boundary.sql` in the separate demo project.

1. Apply all migrations to the demo project.
2. Add the two approved auth user IDs:

   ```sql
   insert into public.demo_allowed_users (user_id)
   values ('<first-user-id>'), ('<second-user-id>')
   on conflict (user_id) do nothing;
   ```

3. Enable the boundary:

   ```sql
   update public.demo_settings
   set enabled = true, updated_at = now();
   ```

4. Set `DEMO_ALLOWED_USER_IDS` in the demo deployment to the same two IDs.
5. Disable public sign-ups and keep `MESSAGING_MODE=simulated`.
6. Set the `DEMO_SUPABASE_*` values and both demo account credential pairs,
   then run `npm run verify:demo`. Every check must pass.
7. Run the private-demo browser check with `DEMO_BASE_URL` and the same
   credentials.

The boundary is off by default. Do not enable it on local or live projects;
those environments keep normal anonymous clinic reads and public booking.

## Next

Continue to [Phase 07: Launch](phase07-launch.md).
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
