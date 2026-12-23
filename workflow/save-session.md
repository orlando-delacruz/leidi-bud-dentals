# Save Session Snapshot

Written by `/save`, read by `/load`. Only the text between the markers changes.

<!-- SESSION_SNAPSHOT_START -->

# Latest Session Snapshot

## 1. Session Metadata

- Saved at: 2026-12-24 (local)
- Repository: `C:\Users\SSD-ORLANDO\Documents\Project\leidi-buds-v2`
- Remote: `origin` = https://github.com/orlando-delacruz/leidi-bud-dentals (public, default branch `develop`)
- Branch: `develop`; HEAD: `4d2d191` (same as `origin/develop`)
- Tool and model: Claude Code (desktop); Claude Sonnet 5.6
- Objective: put the project online so the owner can view it and code from a phone.
- Context: long session, compacted and rewound at times; some details come from summaries.

## 2. Current Project State

- Live site: https://leidi-bud-clinic.vercel.app (answered 200 at save time). Vercel project `leidi-bud-clinic` in Orlando Workspace; production branch `develop`.
- Online database: Supabase project `leidi-bud-demo` (ref `gsismqeugtbxtybvecyi`, Singapore, free plan, org Orlando Space). Migrations 0001 to 0010 and `supabase/data/clinic.sql` were loaded through the SQL editor.
- Supabase's Vercel connection syncs the database variables to Production only. `src/env.ts` falls back to `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`.
- Owner account `orlando.delacruz.dev@gmail.com` has role `owner`, active (verified in the database). Sign-in with its password was not tried.
- `APP_ENV` is unset (local mode), messaging simulated. The site is open to the public.
- The separate Vercel project `leidi-bud-dentals` (71 days older) was not touched; assumed to be v1.

## 3. Important Decisions

- Demo mode left off so the owner can view the site without demo accounts.
- Claude does not type or paste passwords or secret keys; keys were moved by the service integration.
- Owner accepted the Vercel marketplace terms step and said they have consent for the patient photos (written consent not seen; checklist boxes unticked).
- Price editing is undecided (view only).
- Commit and push only when the owner asks; no new dependencies.

## 4. Completed Work

- Login and staff panel redesign, pushed to `develop` (see git log).
- Cloud-session setup: `.claude/settings.json` hook, `scripts/cloud-setup.sh`, `docs/cloud-coding.md`.
- Online database, Vercel connection, production branch change, and commit `4d2d191` (variable name fallback).
- Checked on the live site at phone size: homepage, booking page (both branches load), staff sign-in page.

## 5. Git Working Tree

- Staged, unstaged, untracked: none before this save (verified).
- This save changes `workflow/save-session.md` (this session; not committed or pushed).

## 6. Pending Tasks

- Owner: connect Claude to GitHub at claude.ai/code as `orlando-delacruz` (not confirmed done), then test one small change from the phone through to the live site.
- Owner: turn off "Allow new users to sign up" in the Supabase Authentication settings (not confirmed done).
- No clinic hours are loaded online, so patients cannot pick a time. Add real hours only after the clinic confirms them.
- Preview deployments from other branches have no database variables.
- Later database migrations are not applied to the online project automatically.
- Stage 7 final check, review findings, clinic confirmations, release tasks: `docs/tasks/implementation-plan.md` (its release section does not yet mention the live deployment).
- Update `docs/ui.md`, `docs/ux.md`, `docs/cloud-coding.md` (it still says there is no hosted preview).

## 7. Verification State

- For `4d2d191`: `npm run check` 0 errors, unit tests 83 of 83, production build succeeded locally and read both branches using only the Supabase variable names.
- Last full staff browser run (before stage 6 commit): 51 of 51.
- One calendar live-update test failed once, then passed 12 of 12.
- Not performed: contract, integration and database tests; online staff sign-in and online booking; real devices; any cloud session.

## 8. Next Session Instructions

- First action: wait for the owner's request.
- A Supabase SQL Editor tab was left open in Chrome with an unsaved query; safe to discard.
- `gh` on this laptop uses `orlando-delacruz`; return with `gh auth switch --user orlando-afhomes`.
- `vercel` CLI is linked to `leidi-bud-clinic` in this folder (`.vercel/` is ignored by Git).
- Warnings: the repository and site are public; never commit `.env` files or real patient data; never touch the other Supabase projects (`ordacy`, Amara Feeds).

## 9. Execution Recommendation

- UI tweaks and docs: Sonnet 5.6, medium. Access rules, database or production changes: Opus 5.6, high. Ultracode off.

<!-- SESSION_SNAPSHOT_END -->
