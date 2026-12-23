# Coding from a phone

Claude Code cloud sessions work on the GitHub copy of this project, so the laptop can be off.

## Every time

1. Open the Claude app, tap **Code**, and start a session.
2. Pick `orlando-delacruz/leidi-bud-dentals` and the `develop` branch.
3. Describe the change. Claude pushes its work to a new branch; review it and create a pull request.

## What the session can do

- `scripts/cloud-setup.sh` installs the packages with Node 24 when a session starts.
- Type, lint, format and unit checks work right away: `npm run check`, `npm run lint`, `npm run format:check`, `npm run test:unit`.
- Database and browser tests need a local Supabase. Ask Claude to "start Supabase with `npx supabase start` and fill in `.env` from its output". This is heavy and has not been tried in a cloud session yet.
- There is no live preview of the app on the phone. A hosted preview (for example Vercel) would be a separate setup.

Never put real keys or patient data in the cloud environment settings or in this repository.
