# Save Session Snapshot

Written by `/save`, read by `/load`. Only the text between the markers changes.

<!-- SESSION_SNAPSHOT_START -->

# Latest Session Snapshot

## 1. Session Metadata

- Saved at: 2026-12-23, about 15:20 local
- Repository: `C:\Users\SSD-ORLANDO\Documents\Project\leidi-buds-v2`
- Branch: `develop`; HEAD: `15fbfab`
- Tool and model: Claude Code (desktop), Claude Sonnet 5.6 and Opus 5.6
- Objective: finish landing follow-ups, then redesign `/book` with real clinic data as a single source of truth (database) and refine its UI from owner feedback.
- Phase: built and running locally. No task is in progress.
- Context: long session; details below come from this conversation and a Git check at save time.

## 2. Current Project State

- `/book` rebuilt to the approved mockup (Claude design artifact "Leidi Bud booking page"; the app has since moved past the mockup): branch cards with pin icon (name only), treatment groups and list (shown before a branch is picked), "Others" with a message box, day and time pickers, "Your visit" card. Code: `src/routes/(public)/book/`, `src/lib/features/booking/`.
- Landing, `/book`, `/privacy`, `/terms` share the landing header and footer (no booking banner outside the landing page). Only `/offline` uses the old plain shell.
- Database holds branches, contacts, 10 groups and 59 catalog services: `supabase/migrations/0010_clinic_catalog.sql`, `supabase/data/clinic.sql` (loaded before `seed.sql` by `supabase/config.toml`). Catalog service IDs start with `ca7a1095-`. Branch IDs are `f1000000-0000-4000-8000-00000000000{1,2}` (San Juan, Rosario).
- `appointments.patient_note` (max 300) stores the "Others" message; shown on the staff appointments page.
- Local database (checked at save): San Juan and Rosario active; two "Staff Test" branches switched off; 59 catalog services.
- `http://localhost:5173/book` answered 200 at save. Dev server runs in the app's terminal tab `c1`. Local Supabase uses `553xx` ports.

## 3. Important Decisions

- Owner approved: price ranges on the public site, database as the single source of truth, mockup first, the build plan including the migration.
- Source data: the v1 site `https://leidibuddentals.vercel.app/` (home page list and prices, not its conflicting booking form).
- Scroll fade-in on `/book` is off (owner request). Click and selection motion stays.
- Keep `.svelte`, `.module.css`, `.ts` separate; pill buttons, at most 2 words, with icons; short text in both languages; light backgrounds; no new dependencies.
- Nothing committed, pushed or deployed. No destructive database reset without approval.
- Assumption, not confirmed: the branch open days in `supabase/seed.sql` (San Juan Mon/Wed/Fri, Rosario Sun/Tue/Thu, 10:30 to 5:00) are samples for local testing only.

## 4. Completed Work

- Landing follow-ups: clinic checklist and Tagalog review sheet in `workflow/landing/`, draft Privacy and Terms pages, FR-014 wording updated to the language menu.
- Booking redesign, catalog, patient note, booking rule update in `docs/business-rules/br01-booking.md`, README note on data loading.
- UI refinements: install card (`InstallHelp.svelte`), price note card, branch icons.
- Tests added: `tests/unit/clinic-format.test.ts`, `tests/unit/booking-days.test.ts`, patient-note cases, updated `public-booking` and `public-bundle` specs.
- Fixed a bug introduced this session: catalog IDs collided with closure test IDs and tests deleted two services.

## 5. Git Working Tree

- Staged: none. Deleted or renamed: none shown by Git.
- Unstaged: 24 tracked files under `docs/` and `scripts/` (some pre-existing before the earlier session; this session added docs-sync output and rule text).
- Untracked: the whole app (`src/`, `static/`, `supabase/`, `tests/`, config files), `workflow/`, `docs/review/`, `README.md`, `AGENTS.md`, `CLAUDE.md`.

## 6. Pending Tasks

- Clinic must confirm: branch open days (must not overlap), phone 0912 345 6789, treatment list and prices, 5 missing prices, treatment lengths (all 30 minutes), Tagalog names, privacy and terms wording, retention and privacy contact, reviews and photos, FAQ answers. See `workflow/landing/clinic-checklist.md`.
- Native speaker review: `workflow/landing/tagalog-review.md`.
- No staff screen edits prices or groups yet.
- Before a hosted project: apply migrations, load `supabase/data/clinic.sql` once, set real open days.
- Implementation review batches 3 to 6 and hosted demo verification (`IR-AE3CAE81FD7D5BA2`) are still open; see `docs/review/implementation-review.md`. Do not start a batch without approval.

## 7. Verification State

- Lint and type check: passed after the last change.
- Unit tests: 71 passed earlier in the session.
- Unit, contract and integration together: 101 of 102; the failure (`staff.test.ts` owner branch count) is from extra local branches.
- Database tests (run on temporary copies with a different test email, because the local `owner@example.test` login clashes): all passed except 2 in `access.sql` that count existing local rows.
- Browser tests (Chrome desktop and phone): full set 36 passed, 6 skipped after the booking build. Booking and bundle 10 passed after the last logic change. Not rerun after the install card, price note and branch icon styling.
- Not performed: Safari, Firefox, a real phone, production build on a fresh database, `supabase db reset`.
- For database and browser tests, set the two real branches to `active=false` first (their sample hours clash with test hours), then back to `true`.

## 8. Next Session Instructions

- First action: ask what to refine or whether to commit.
- Read `src/routes/(public)/book/+page.svelte` and `src/lib/features/booking/` before changing the page.
- Approval needed for: commits, deploys, database resets, review batches.
- Docs are synced with `node scripts/sync-docs.mjs` after changes.

## 9. Execution Recommendation

- UI tweaks: Sonnet 5.6, medium. Database or access-rule changes: Opus 5.6, high.

<!-- SESSION_SNAPSHOT_END -->
