# Remaining tasks

As of 2026-12-24, on branch `develop`, pushed to [GitHub](https://github.com/orlando-delacruz/leidi-bud-dentals). The [live demo](https://leidi-bud-clinic.vercel.app) is public and deploys from `develop`.

## Done recently

- [x] Hosted setup: online database and Vercel deployment
- [x] Open days and hours loaded on the live site: San Juan Monday, Wednesday, Friday and Sunday; Rosario Tuesday and Thursday; 9 a.m. to 5 p.m., a start every 15 minutes. The booking page's times for 24 to 30 December matched.
- [x] FAQ trimmed to five questions
- [x] Claude connected to GitHub: a cloud session pushed a change that reached the live site

## 1. Finish the admin panel redesign

Stages 1 to 6 are built and committed (sidebar, Calendar, Dashboard, Closures, Team, Settings and Saved schedule). The login page is committed too.

- [x] Stage 7, final check: staff pages on desktop, tablet and phone sizes, static checks, build, unit, contract, integration, database and Chromium browser tests, and an access-rules review. The tablet calendar layout was fixed. iPhone Safari (WebKit) was not run; real devices are listed under small follow-ups.

Design reference: [admin panel canvas](https://claude.ai/artifact/9Bgsq4hLeAp9CKmkGfxhyL).

## 2. Open review findings

From the [implementation review](../review/implementation-review.md), which holds the details. They were not rechecked after the redesign. Fixes need your approval first.

High:

- [x] One-day branch hours (IR-020BCDBEDBEF2A07): migration `0012`, edited under Settings
- [x] Settings changes check saved visits (IR-4D1A9671E87527F3): migration `0011`
- [x] Appointment and reopening updates can be previewed and sent (IR-99DFDC4D92065B30): migration `0013`. Delivery is simulated and the clinic has not approved the wording.
- [ ] Verify: private demo access is enforced only by the app (IR-AE3CAE81FD7D5BA2). The local database tests pass; it still needs the separate hosted demo project.

The three fixes are not live: apply migrations `0011` to `0013` to the online database, then merge into `develop`. Deploying the code first breaks the public pages.

Medium:

- [ ] A settings save can report failure after saving the change (IR-12B84FD9C65787A6)
- [ ] Yenyen cannot pick a different branch when rescheduling (IR-3621DE33772F0ECA)
- [ ] Staff appointment writes lose the original request key on retry (IR-53B554CEC1DBFAA3)
- [ ] The service worker fetches staff code on the public site (IR-5A97A0EBB3A92CC9)
- [ ] Patient updates do not start in the booking language (IR-B993B0B0ECF32E7E)
- [ ] Saved schedules can stay stale after reconnect or sign-out (IR-BF5F80E8A230ACB4)

## 3. Clinic confirmations before going public

- [ ] Written consent for the patient photos, including a parent's consent for the child
- [ ] The rest of the [clinic checklist](../../workflow/landing/clinic-checklist.md): contacts, prices, treatment lengths, reviews, privacy and terms
- [ ] Holiday closures: the weekly hours offer times on holidays such as 25 December and 1 January until a closure is added
- [ ] [Tagalog wording review](../../workflow/landing/tagalog-review.md), plus the newer landing page text
- [ ] Approve the patient update wording in `src/lib/features/messages/templates.ts`, English and Tagalog
- [ ] Decide whether staff can edit prices (view-only for now)

## 4. Release tasks

Listed in [phase 00](../implementation/phase00-setup.md) and the [launch guide](../implementation/phase07-launch.md). Each needs its own approval.

- [ ] Private demo protection set up and checked (T033)
- [ ] Phone, keyboard and screen-reader checks, and clinic approval in both languages (T035)
- [ ] Real SMS and email sending (T036)
- [ ] Live approval and recovery steps (T037)
- [ ] The live site and the GitHub repository are public before the confirmations above. Decide whether to protect the site and make the repository private.
- [ ] Try a Claude session from the phone ([guide](../cloud-coding.md))

## 5. Small follow-ups

- [ ] Turn off "Allow new users to sign up" in the Supabase Authentication settings (not confirmed done)
- [ ] Update the [cloud coding guide](../cloud-coding.md), which still says there is no hosted preview
- [ ] Tests fail against the seeded database: `seed.sql` opening days overlap test branches, and two database tests and one contract test expect only their own branches
- [ ] Run the browser tests on WebKit (iPhone Safari)
- [ ] Try the new pages and the gallery on a real Android phone, iPhone and touchpad
- [ ] One calendar live-update test failed once, then passed 12 of 12 reruns. Watch for it.
- [ ] Remove old practice data from the local database ("Demo" and "Staff Cleaning" services, two inactive "Staff Test" branches)
- [ ] Find out why the local `supabase_vector` container keeps restarting
- [ ] Update the [UI](../ui.md) and [UX](../ux.md) guides to describe the redesigned staff pages
- [ ] Refresh the generated doc sections with `node scripts/sync-docs.mjs` (`--check` reports them out of date)
