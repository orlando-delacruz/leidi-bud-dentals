# Leidi Bud Dentals v2

This app helps patients request dental appointments and clinic staff manage bookings, branch schedules, closures, and patient updates. Public booking supports English and Tagalog. Staff can view a limited saved schedule when their device is offline.

## Run locally

1. Use Node.js 24, Docker, and the Supabase CLI. Run `npm ci` from this folder to install the versions pinned in the lockfile.
2. Run `supabase start` to start the local database and sign-in service. The API uses port `55321`. If you need to reload the migrations and fake seed data, run `supabase db reset --local` only on a disposable local database. This erases its existing data. The reset loads the real clinic catalog from `supabase/data/clinic.sql` (safe to run again; load it once on a new hosted project) and then fake test records from `supabase/seed.sql`, including sample open days.
3. Copy [`.env.example`](.env.example) to `.env.local`. Set `PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and `SUPABASE_SECRET_KEY` from the local Supabase CLI output. Keep `APP_ENV=local` and `MESSAGING_MODE=simulated`. Keep the secret key private.
4. Run `npm run dev` and open the address Vite prints. Open `/book` for patient booking or `/staff/login` for staff sign-in.

Use fake clinic data in local development and the separate private demo. See the [demo checklist](docs/implementation/phase06-demo.md) and [launch approvals](docs/implementation/phase07-launch.md) before sharing a deployment or opening public booking.

## Find your way around

| Folder                                 | What lives there                                                 |
| -------------------------------------- | ---------------------------------------------------------------- |
| [`src/routes`](src/routes)             | Public pages, staff pages, and API endpoints                     |
| [`src/lib/features`](src/lib/features) | Screen code for booking, staff, closures, calendar, and language |
| [`src/lib/server`](src/lib/server)     | Private booking, staff access, scheduling, and delivery logic    |
| [`supabase`](supabase)                 | Database migrations, fake seed data, and database tests          |
| [`tests`](tests)                       | Unit, contract, integration, and browser tests                   |

Start with the [documentation index](docs/README.md), [approved clinic rules](docs/business-rules/br04-index.md), and [implementation phases](docs/implementation/phase00-setup.md).

## Check changes

- Run `npm run check`, `npm run lint`, `npm run format:check`, and `npm run build` for static checks and the build.
- Run `npm run test:unit` for isolated logic. Run `npm run test:contract`, `npm run test:integration`, and `supabase test db` against an isolated local stack with fake data. Some test files skip their cases when the database settings are missing.
- Run `npm run test:e2e` with the local test settings and the Playwright browsers available. The test runner builds and serves the app on port `4317`.
- See the [validation guide](docs/implementation/phase07-launch.md#validation-guide) for the full list. The documentation sync excludes the [implementation review](docs/review/implementation-review.md), which is owned by its review writer.
