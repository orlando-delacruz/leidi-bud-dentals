# Implementation review

## Executive summary

Added a dormant demo database boundary, proved anonymous and unlisted denial locally through pgTAP and the Data API, and added a hosted verification script and release steps. The hosted demo project still needs its allowlist, boundary switch and real-account checks.

## Latest review

- Timestamp — 2026-12-04T02:22:15+00:00
- Id — 38f685d9-da49-4541-9ee4-ecf9555a5d01
- Mode — verify
- Scope — Batch 2B private demo database boundary (IR-AE3CAE81FD7D5BA2) on the local Supabase stack; hosted demo project unavailable.
- Branch — develop
- Commit — 15fbfab
- Worktree — leidi-buds-v2
- Outcome — partial

## Counts

- Critical — 0
- High — 7
- Medium — 8
- Low — 0
- Informational — 0
- Open — 9
- In Progress — 0
- Needs Verification — 1
- Resolved — 5
- Reopened — 0
- Accepted Risk — 0

## Skills

- supabase-postgres-best-practices - applied RLS, security-definer and privilege guidance.
- implementation-review - updated the canonical report with the bundled writer.

## Validation results

- supabase migration up --local - applied 0009\_demo\_boundary.sql.
- supabase test db --local - 183 passed across 7 files, including 22 new demo-boundary checks.
- Local Data API - anonymous branch read returned \[\] and anonymous booking returned 401 after enabling the boundary; normal reads returned after disabling it.
- npm run verify:demo against the local stack with temporary allowed and denied accounts - 10 passed, 0 failed; temporary users and clinic data removed.
- npm test - 96 passed across 13 files.
- npx playwright test - 45 passed, 9 hosted-demo cases skipped.
- npm run check, npm run lint, npm run format:check and npm run build - passed.
- node scripts/sync-docs.mjs --check - Documentation is in sync.

## Coverage

- Demo database boundary - allowlist and settings tables, staff helper guards, public configuration policies, availability and guest booking functions, service-role behavior, and normal local flows with the boundary off.

## Limitations

- The hosted demo project was not available, so the boundary was not enabled or tested there. Run npm run verify:demo and the private-demo browser check with the two real accounts before sharing.
- The local clinic seed was already empty; the verification used isolated fixtures and temporary accounts, all removed after the run.

## Remediation priorities

- Enable the demo boundary in the separate demo Supabase project, add the two approved auth user IDs, and run the hosted verification before sharing.

## Active findings

### IR-020BCDBEDBEF2A07 — One-day branch hours are missing

- Category — Frontend and database
- Severity — High
- Status — Open
- Description — Yenyen cannot set one date’s complete hours and breaks or remove the exception to restore weekly hours.
- Evidence — Settings accepts weekday windows. The database only stores weekly windows, and availability selects them by weekday. The separate closure feature covers full-day closures.
- Cause — The dated schedule and its precedence over weekly hours have no implementation.
- Impact — The clinic cannot model a shortened or shifted day without changing its weekly schedule or closing the full date.
- Recommendation — Add a dated override in the settings and scheduling functions, with tests for replacing and restoring weekly hours, branch overlap, and conflicts with saved visits.
- First detected — 2026-12-03T23:56:39+00:00
- Last verified — 2026-12-03T23:56:39+00:00
- Location — docs/implementation/phase00-setup.md:133
- Location — src/routes/(staff)/staff/settings/+page.server.ts:49-61
- Location — supabase/migrations/0001\_clinic\_configuration.sql:32-40
- Location — supabase/migrations/0005\_clinic\_transactions.sql:152-160

### IR-4D1A9671E87527F3 — Some settings changes ignore existing visits

- Category — Backend and database
- Severity — High
- Status — Open
- Description — Changing service length, branch time zone or other booking settings can leave saved visits inconsistent with the new configuration.
- Evidence — Service and offering writes update records directly with no check for affected visits. Weekly edits check whether stored appointment bounds fit the new hours, then apply new cleanup minutes without checking the new occupied intervals. The conflict response does not identify the affected visits.
- Cause — Individual settings writes do not share a conflict check against the proposed effective schedule.
- Impact — An appointment may retain timing that no longer fits the service, cleanup buffer, or branch calendar. Staff also lack a list of bookings to resolve when weekly hours are rejected.
- Recommendation — Validate changes against future visits using the proposed timings in a locked transaction. Show the owner which visits need attention before saving a conflicting change.
- First detected — 2026-12-03T23:56:39+00:00
- Last verified — 2026-12-03T23:56:39+00:00
- Location — docs/business-rules/br01-booking.md:14-23
- Location — src/lib/server/configuration.ts:169-185
- Location — src/lib/server/configuration.ts:284-305
- Location — src/lib/server/configuration.ts:323-348
- Location — supabase/migrations/0005\_clinic\_transactions.sql:945-982

### IR-99DFDC4D92065B30 — Staff cannot send several required appointment updates

- Category — Frontend and backend
- Severity — High
- Status — Open
- Description — Staff can change appointment status and reopen a branch. The matching preview and send paths for confirmation, decline, cancellation, reschedule and reopening are absent.
- Evidence — The appointment actions save and redirect. The reopening function stops queued closure notices and removes the closure. The only patient delivery actions work with an existing closure and its impacts.
- Cause — The preview and delivery workflow is wired only to closure notices.
- Impact — Staff cannot send the agreed bilingual updates from the app. After reopening, the app cannot offer a follow-up to eligible patients who were told about the closure.
- Recommendation — Extend the existing preview, send, status, and retry workflow to the missing events. Preserve the records needed to select only eligible reopening recipients.
- First detected — 2026-12-03T23:56:39+00:00
- Last verified — 2026-12-03T23:56:39+00:00
- Location — docs/implementation/phase00-setup.md:137-142
- Location — docs/implementation/phase04-closures.md:7-11
- Location — src/routes/(staff)/staff/appointments/+page.server.ts:214-265
- Location — src/routes/(staff)/staff/closures/+page.server.ts:101-130
- Location — supabase/migrations/0005\_clinic\_transactions.sql:882-894

### IR-AE3CAE81FD7D5BA2 — Private demo access is enforced only by the app

- Category — API and deployment
- Severity — High
- Status — Needs Verification
- Description — The private demo's app gate covers pages and actions, but the Supabase Data API has separate access rules. Migration 0009 adds a dormant demo boundary, but the hosted demo project has not been configured or verified.
- Evidence — The SvelteKit hook consults the demo allowlist. Migration 0009 adds public.demo\_settings, public.demo\_allowed\_users, demo-aware staff helpers, configuration policies, and guards in get\_available\_slots and request\_guest\_appointment. The boundary is off by default. On the local stack, 22 pgTAP checks proved anonymous and unlisted access denial and allowed-user booking; the local Data API returned \[\] for an anonymous branch read and 401 for an anonymous booking while enabled, then normal rows after disabling. The hosted demo project was not available, so its allowlist, switch and real-account checks remain unverified.
- Cause — The app and Vercel gates protect the web deployment, while the data API has separate access rules.
- Impact — A private deployment cannot rely on these gates alone to limit all access to demo records and booking operations.
- Recommendation — Enable the boundary in the separate demo project, add the two approved auth user IDs, keep DEMO\_ALLOWED\_USER\_IDS in sync, and run npm run verify:demo plus the private-demo browser check with the two real accounts before sharing.
- First detected — 2026-12-03T23:56:39+00:00
- Last verified — 2026-12-03T23:56:39+00:00
- Location — supabase/migrations/0009\_demo\_boundary.sql:1-430
- Location — supabase/tests/demo\_boundary.sql:1-340
- Location — scripts/verify-demo-boundary.mjs:1-240
- Location — docs/implementation/phase06-demo.md:29-58
- Location — src/lib/server/auth.ts:95-114
- Location — src/lib/features/calendar/calendar-realtime.ts:1-6
- Location — supabase/migrations/0001\_clinic\_configuration.sql:140-166
- Location — supabase/migrations/0005\_clinic\_transactions.sql:1006-1009
- Prior evidence (prior observation) — The SvelteKit hook consults the demo allowlist. The Supabase policies allow anonymous clinic configuration reads and public booking functions, and the browser calendar client uses a publishable key. No demo-specific database restrictions are in the repository.

### IR-12B84FD9C65787A6 — A settings save can report failure after committing the change

- Category — Backend
- Severity — Medium
- Status — Open
- Description — Branch, service and offering edits write the settings first and create the audit record in a separate request.
- Evidence — The first request commits before the audit insert runs. If the audit insert fails, the result becomes an error even though the settings already changed. Repeating a new service submission can insert another service.
- Cause — The protected change and its accompanying audit record do not share a transaction.
- Impact — The owner can see a failure message after a successful mutation, with missing audit history or duplicate records after a retry.
- Recommendation — Commit the settings change and its audit row together. Reuse the same operation identifier across retries of one save.
- First detected — 2026-12-03T23:56:39+00:00
- Last verified — 2026-12-03T23:56:39+00:00
- Location — src/lib/server/configuration.ts:171-189
- Location — src/lib/server/configuration.ts:289-308
- Location — src/lib/server/configuration.ts:327-351
- Location — src/lib/server/configuration.ts:365-381
- Location — docs/implementation/phase00-setup.md:147

### IR-3621DE33772F0ECA — Yenyen cannot select a different branch when rescheduling

- Category — Frontend
- Severity — Medium
- Status — Open
- Description — The owner calendar lacks a destination branch selector when moving an appointment.
- Evidence — The form always sends the current branch as a hidden value and only offers a new day and time. The server action already accepts a destination branch and the database checks the owner role.
- Cause — Support for moving between branches exists below the screen but is unavailable in the normal staff workflow.
- Impact — Yenyen cannot move a booking between branches without staff resorting to separate operations that can lose the original reservation.
- Recommendation — Add an owner-only destination branch and availability picker using the existing reschedule operation. Verify a failed move leaves the original appointment intact.
- First detected — 2026-12-03T23:56:39+00:00
- Last verified — 2026-12-03T23:56:39+00:00
- Location — docs/business-rules/br01-booking.md:9-11
- Location — src/routes/(staff)/staff/appointments/+page.svelte:302-343
- Location — src/routes/(staff)/staff/appointments/+page.server.ts:231-264
- Location — supabase/migrations/0005\_clinic\_transactions.sql:695-701

### IR-53B554CEC1DBFAA3 — Staff appointment writes lose the original request key on retry

- Category — API and backend
- Severity — Medium
- Status — Open
- Description — A second submission of a staff appointment action is treated as a different operation.
- Evidence — The page action generates a fresh request ID for create, reschedule and status changes. Database replay requires the original key.
- Cause — The database has replay support but the application generates identifiers after receiving each attempt.
- Impact — A response lost after saving can make a retry look like a new action or a scheduling conflict. A repeated reschedule can create another audit event and owner SMS intent.
- Recommendation — Create a request ID for the form intent and reuse it until the details change. Test retries after successful writes whose response was interrupted.
- First detected — 2026-12-03T23:56:39+00:00
- Last verified — 2026-12-03T23:56:39+00:00
- Location — docs/implementation/phase04-closures.md:35-38
- Location — src/routes/(staff)/staff/appointments/+page.server.ts:183-201
- Location — src/routes/(staff)/staff/appointments/+page.server.ts:253-260
- Location — src/routes/(staff)/staff/appointments/+page.server.ts:289-298
- Location — supabase/migrations/0005\_clinic\_transactions.sql:5-36

### IR-5A97A0EBB3A92CC9 — The service worker fetches staff code on the public site

- Category — Frontend performance
- Severity — Medium
- Status — Open
- Description — The public booking route is separate, but browser installation of the offline worker requests all built assets, including the staff calendar bundle.
- Evidence — The worker calls cache.addAll with every immutable asset on install. The local build contains separate public and staff chunks, including a 234.80 kB staff appointment chunk. The current bundle test checks page-side request names and entry presence; it does not assert which worker fetches occur.
- Cause — The worker's installation cache is broader than the approved public and offline routes.
- Impact — First-visit users may download and store staff code they never use. The zero-staff-download acceptance check is incomplete.
- Recommendation — Limit installation caching to the assets needed for approved offline pages and measure initial network requests from both the page and its service worker.
- First detected — 2026-12-03T23:56:39+00:00
- Last verified — 2026-12-03T23:56:39+00:00
- Location — src/service-worker.ts:9-29
- Location — docs/implementation/phase00-setup.md:168
- Location — tests/e2e/public-bundle.spec.ts:33-68

### IR-B993B0B0ECF32E7E — Patient updates do not start in the booking language

- Category — Frontend and backend
- Severity — Medium
- Status — Open
- Description — A booking completed in Tagalog is saved without its language, and closure preview starts in English.
- Evidence — The guest action and database write no language field. The closure workspace initializes one English choice for the whole preview.
- Cause — The public language selection is a display preference and is not linked to a saved appointment.
- Impact — Staff must guess a patient's preferred language, especially when selected patients booked in different languages.
- Recommendation — Save the booking language with each appointment, default staff-created appointments to English, and show the patient's language in the preview before allowing an override.
- First detected — 2026-12-03T23:56:39+00:00
- Last verified — 2026-12-03T23:56:39+00:00
- Location — docs/business-rules/br02-operations.md:12-15
- Location — src/routes/(public)/book/+page.server.ts:25-44
- Location — supabase/migrations/0005\_clinic\_transactions.sql:273-287
- Location — src/routes/(staff)/staff/closures/+page.svelte:12-15

### IR-BF5F80E8A230ACB4 — Saved schedules can stay stale after reconnect or sign-out

- Category — Frontend
- Severity — Medium
- Status — Open
- Description — The schedule refresh and cleanup depend on which screen is open and whether browser enhancement runs.
- Evidence — The live calendar saves a snapshot only when branch and date change. Reconnect refreshes calendar data but preserves the deduplication key for the saved snapshot. The offline view sets the saved payload before checking access. The sign-out form clears local storage only via its enhanced JavaScript callback.
- Cause — Snapshot lifecycle is spread across separate page effects and sign-out enhancement.
- Impact — A same-day view can keep an old copy, or a regular form sign-out can leave a de-identified schedule on a shared browser.
- Recommendation — Use a shared lifecycle for revalidation and clearing, including sign-out and reconnect. Hide stored data during online authorization and test that concurrent refreshes cannot restore cleared data.
- First detected — 2026-12-03T23:56:39+00:00
- Last verified — 2026-12-03T23:56:39+00:00
- Location — docs/implementation/phase05-offline.md:6-10
- Location — src/routes/(staff)/staff/appointments/+page.svelte:91-124
- Location — src/lib/features/calendar/OfflineSchedule.svelte:42-70
- Location — src/routes/(staff)/staff/+layout.svelte:57-64
- Location — src/routes/(staff)/staff/logout/+server.ts:4-10


## Resolved findings

### IR-4C82E3D83309EA0E — Public booking validation is weaker at the database entry point

- Category — API and database
- Severity — High
- Status — Resolved
- Description — The database accepts public bookings with a nonblank contact even when it is invalid.
- Evidence — The form service checks phone and email format. The database function granted to the anonymous role only checks that one value is nonblank, then stores it in a pending appointment.
- Cause — A validation rule is enforced in the web action but missing from the other public write boundary.
- Impact — An unreachable patient can still hold a time that someone else could book.
- Recommendation — Use one protected public entry point or enforce the approved contact validation wherever a guest hold can be written. Add a database-level test and assess booking abuse controls before public launch.
- First detected — 2026-12-03T23:56:39+00:00
- Last verified — 2026-12-04T01:34:03+00:00
- Location — supabase/migrations/0008\_write\_boundaries.sql:9-47
- Location — supabase/tests/write\_boundary.sql:330-420
- Location — src/lib/server/bookings.ts:45-68
- Prior evidence (resolution) — Migration 0008 adds a before insert/update trigger that normalizes the accepted phone separators, rejects invalid phone or email values and blank contacts, and stores normalized values. The 28-test write-boundary suite passed invalid phone, invalid email, blank contact and normalization cases; public booking and staff contract tests also passed.

### IR-551034EA53B01396 — Two staff submissions can queue duplicate closure messages

- Category — Backend
- Severity — High
- Status — Resolved
- Description — Two simultaneous sends can create separate notifications for the same closed date, visit, and channel.
- Evidence — Each send creates a new event ID. The code checks for an existing notification and inserts in separate calls. The unique constraint includes the new event ID, so competing sends with different event IDs satisfy it. The sender claims notifications by ID.
- Cause — The database does not enforce a stable identity for the intended one-time closure notice.
- Impact — A patient can receive duplicate SMS or emails. Live delivery would also charge for both attempts.
- Recommendation — Enforce a stable unique key for closure, visit, channel and notice type. Create or reuse the intent atomically and add a concurrent send test with the fake provider.
- First detected — 2026-12-03T23:56:39+00:00
- Last verified — 2026-12-04T01:34:03+00:00
- Location — supabase/migrations/0008\_write\_boundaries.sql:53-58
- Location — supabase/migrations/0008\_write\_boundaries.sql:61-186
- Location — src/lib/server/delivery.ts:110-145
- Location — tests/integration/delivery.test.ts:344-375
- Location — supabase/tests/write\_boundary.sql:488-530
- Prior evidence (resolution) — Checked the local database before the migration: 0 duplicate closure-notice groups and 0 patient notices. Added a partial unique index on closure, visit and channel for patient notices and moved queueing into queue\_closure\_notices. The concurrent send integration test returned the same notification ID from both calls and exactly one row; the database duplicate insert test returned 23505.

### IR-B3AB9498BEAAA305 — Staff and owner writes can bypass scheduling and audit safeguards

- Category — Database
- Severity — High
- Status — Resolved
- Description — The database allows direct appointment and closure writes alongside the approved functions used by the app.
- Evidence — The table permissions allow authenticated writes under branch and role policies. The open-hours checks, booking/closure coordination, impacted-visit creation, reopening cleanup, and audit records are in separate functions. The appointment exclusion constraint only protects overlapping active appointments.
- Cause — Row access rules apply to the affected branch but do not enforce the booking or closure workflow.
- Impact — A permitted write can leave an invalid reservation, omit closure impacts or leave queued notices unreconciled. Audit history may be incomplete.
- Recommendation — Restrict direct write permissions to the minimum required. Route mutations through protected database functions and add checks for forbidden table writes and successful audited actions.
- First detected — 2026-12-03T23:56:39+00:00
- Last verified — 2026-12-04T01:34:03+00:00
- Location — supabase/migrations/0008\_write\_boundaries.sql:188-266
- Location — src/lib/server/closures.ts:196-221
- Location — src/routes/(staff)/staff/closures/+page.server.ts:300-332
- Location — supabase/tests/write\_boundary.sql:5-320
- Prior evidence (resolution) — Migration 0008 revokes insert, update and delete on appointments, closures and closure\_impacts from public, anon and authenticated. Protected functions remain the write path; record\_closure\_messenger replaces the direct Messenger update and audits atomically. The 28-test write-boundary suite passed with owner and staff direct-write denials and successful RPC create, cancel, Messenger and reopen actions. Contract and full browser suites also passed.

### IR-012410F78F884382 — Documentation sync would overwrite the review writer's report format

- Category — Documentation tooling
- Severity — Medium
- Status — Resolved
- Description — The documentation updater includes the canonical implementation review in its generated-reference scan.
- Evidence — After the report writer saved its first run, the normal check exited 1 and named only docs/review/implementation-review.md. The sync appends a reference block to Markdown without one. The review writer validates exact content before loading history. A one-time filtered sync refreshed the other generated references and left the report intact.
- Cause — Both tools assume ownership of the same generated Markdown file.
- Impact — The documentation check fails after saving a healthy report. Running the updater in write mode would change the report format and block future review updates.
- Recommendation — Exclude the canonical review report from documentation sync and add a focused test. Until then, keep the normal sync in check-only mode.
- First detected — 2026-12-03T23:58:20+00:00
- Last verified — 2026-12-04T00:20:02+00:00
- Location — scripts/sync-docs.mjs:5-13
- Location — scripts/sync-docs.mjs:181-185
- Location — scripts/sync-docs.test.mjs:80-97
- Prior evidence (resolution) — Added an explicit excludedDocuments set for docs/review/implementation-review.md and the writer pending file in scripts/sync-docs.mjs. A new test seeds a report with its machine-readable marker, runs the sync and check modes, and asserts the report stays byte-identical with no docs-sync markers. Fresh results: node --test scripts/sync-docs.test.mjs 4/4 passed; node scripts/sync-docs.mjs --check reported Documentation is in sync; report.py read returned the same revision before and after the sync.

### IR-B7B1BC5FFBDEF0B0 — Closure notices can still use visits that are no longer affected

- Category — Backend
- Severity — Medium
- Status — Resolved
- Description — A historical closure impact can remain eligible for new closure messages after a visit starts, is cancelled, or moves to a different branch or day.
- Evidence — The initial closure write selects future pending and confirmed appointments. The send path reads stored impact IDs and contact fields. It does not check the current appointment status, branch, start time, or local date before queuing.
- Cause — The initial list preserves history, while sending treats membership in that historical list as current eligibility.
- Impact — Patients can receive a misleading closure notice about a visit that has already started or is booked elsewhere.
- Recommendation — Keep impact history and recheck current visit eligibility in the same database operation that queues new notices. Add cases for moved, cancelled, and already-started visits.
- First detected — 2026-12-03T23:56:39+00:00
- Last verified — 2026-12-04T01:34:03+00:00
- Location — supabase/migrations/0008\_write\_boundaries.sql:61-186
- Location — tests/integration/delivery.test.ts:377-500
- Location — supabase/tests/write\_boundary.sql:532-680
- Prior evidence (resolution) — queue\_closure\_notices now takes the clinic and branch-date locks and rechecks status, branch, local date and start time before queueing. Delivery integration tests confirmed cancelled, moved and already-started visits produce no notice; reopening while queued changes the notice to skipped and dispatch sends nothing. The write-boundary database suite also passed these eligibility cases.

## Review history

- 2026-12-04T02:22:15+00:00 · 38f685d9-da49-4541-9ee4-ecf9555a5d01 · verify · partial · Added a dormant demo database boundary, proved anonymous and unlisted denial locally through pgTAP and the Data API, and added a hosted verification script and release steps. The hosted demo project still needs its allowlist, boundary switch and real-account checks.
- 2026-12-04T01:34:03+00:00 · e671d2a5-053e-4287-bdde-85281a6e1d2e · verify · complete · Closed direct booking and closure write paths, validated patient contacts in the database, and made closure notices unique and eligibility-checked at send time. Verified overlapping sends, cancelled/moved/started visits, reopen-while-queued, uncertain outcomes, and normal booking and closure screens.
- 2026-12-04T00:20:02+00:00 · 0e29aba7-41a9-4d68-95c0-08ca0facaf9c · verify · complete · Excluded the canonical implementation review report from documentation sync, added a focused regression test, and verified the normal sync check and report writer.
- 2026-12-03T23:58:20+00:00 · 9b318f51-cf29-45d2-b4bb-ecd9a9f1d824 · codebase follow-up · complete · Reviewed the public and staff screens, API endpoints, PostgreSQL migrations, and server-side workflows against the approved scheduling and clinic rules. Fix the table-write permissions and closure delivery protections before sharing the demo. Finish date-specific hours, settings conflict checks and missing patient notices before opening public booking. A final integration check also found that the documentation updater claims the review report. The report remains readable by its own writer.
- 2026-12-03T23:56:39+00:00 · f73300c0-f552-41d4-b24f-3dbc30fe7c00 · codebase · complete · Reviewed the public and staff screens, API endpoints, PostgreSQL migrations, and server-side workflows against the approved scheduling and clinic rules. Fix the table-write permissions and closure delivery protections before sharing the demo. Finish date-specific hours, settings conflict checks and missing patient notices before opening public booking.

<!-- implementation-review:v1
{"findings":[{"category":"Database","cause":"Row access rules apply to the affected branch but do not enforce the booking or closure workflow.","description":"The database allows direct appointment and closure writes alongside the approved functions used by the app.","evidence":"The table permissions allow authenticated writes under branch and role policies. The open-hours checks, booking/closure coordination, impacted-visit creation, reopening cleanup, and audit records are in separate functions. The appointment exclusion constraint only protects overlapping active appointments.","first_detected":"2026-12-03T23:56:39+00:00","history":[{"text":"Migration 0008 revokes insert, update and delete on appointments, closures and closure_impacts from public, anon and authenticated. Protected functions remain the write path; record_closure_messenger replaces the direct Messenger update and audits atomically. The 28-test write-boundary suite passed with owner and staff direct-write denials and successful RPC create, cancel, Messenger and reopen actions. Contract and full browser suites also passed.","type":"resolution"}],"id":"IR-B3AB9498BEAAA305","impact":"A permitted write can leave an invalid reservation, omit closure impacts or leave queued notices unreconciled. Audit history may be incomplete.","key":"protected-writes-outside-transaction","last_verified":"2026-12-04T01:34:03+00:00","locations":["supabase/migrations/0008_write_boundaries.sql:188-266","src/lib/server/closures.ts:196-221","src/routes/(staff)/staff/closures/+page.server.ts:300-332","supabase/tests/write_boundary.sql:5-320"],"recommendation":"Restrict direct write permissions to the minimum required. Route mutations through protected database functions and add checks for forbidden table writes and successful audited actions.","severity":"High","status":"Resolved","title":"Staff and owner writes can bypass scheduling and audit safeguards"},{"category":"Backend","cause":"The database does not enforce a stable identity for the intended one-time closure notice.","description":"Two simultaneous sends can create separate notifications for the same closed date, visit, and channel.","evidence":"Each send creates a new event ID. The code checks for an existing notification and inserts in separate calls. The unique constraint includes the new event ID, so competing sends with different event IDs satisfy it. The sender claims notifications by ID.","first_detected":"2026-12-03T23:56:39+00:00","history":[{"text":"Checked the local database before the migration: 0 duplicate closure-notice groups and 0 patient notices. Added a partial unique index on closure, visit and channel for patient notices and moved queueing into queue_closure_notices. The concurrent send integration test returned the same notification ID from both calls and exactly one row; the database duplicate insert test returned 23505.","type":"resolution"}],"id":"IR-551034EA53B01396","impact":"A patient can receive duplicate SMS or emails. Live delivery would also charge for both attempts.","key":"closure-notices-race","last_verified":"2026-12-04T01:34:03+00:00","locations":["supabase/migrations/0008_write_boundaries.sql:53-58","supabase/migrations/0008_write_boundaries.sql:61-186","src/lib/server/delivery.ts:110-145","tests/integration/delivery.test.ts:344-375","supabase/tests/write_boundary.sql:488-530"],"recommendation":"Enforce a stable unique key for closure, visit, channel and notice type. Create or reuse the intent atomically and add a concurrent send test with the fake provider.","severity":"High","status":"Resolved","title":"Two staff submissions can queue duplicate closure messages"},{"category":"Backend","cause":"The initial list preserves history, while sending treats membership in that historical list as current eligibility.","description":"A historical closure impact can remain eligible for new closure messages after a visit starts, is cancelled, or moves to a different branch or day.","evidence":"The initial closure write selects future pending and confirmed appointments. The send path reads stored impact IDs and contact fields. It does not check the current appointment status, branch, start time, or local date before queuing.","first_detected":"2026-12-03T23:56:39+00:00","history":[{"text":"queue_closure_notices now takes the clinic and branch-date locks and rechecks status, branch, local date and start time before queueing. Delivery integration tests confirmed cancelled, moved and already-started visits produce no notice; reopening while queued changes the notice to skipped and dispatch sends nothing. The write-boundary database suite also passed these eligibility cases.","type":"resolution"}],"id":"IR-B7B1BC5FFBDEF0B0","impact":"Patients can receive a misleading closure notice about a visit that has already started or is booked elsewhere.","key":"closure-notices-stale-impact","last_verified":"2026-12-04T01:34:03+00:00","locations":["supabase/migrations/0008_write_boundaries.sql:61-186","tests/integration/delivery.test.ts:377-500","supabase/tests/write_boundary.sql:532-680"],"recommendation":"Keep impact history and recheck current visit eligibility in the same database operation that queues new notices. Add cases for moved, cancelled, and already-started visits.","severity":"Medium","status":"Resolved","title":"Closure notices can still use visits that are no longer affected"},{"category":"Frontend and database","cause":"The dated schedule and its precedence over weekly hours have no implementation.","description":"Yenyen cannot set one date’s complete hours and breaks or remove the exception to restore weekly hours.","evidence":"Settings accepts weekday windows. The database only stores weekly windows, and availability selects them by weekday. The separate closure feature covers full-day closures.","first_detected":"2026-12-03T23:56:39+00:00","history":[],"id":"IR-020BCDBEDBEF2A07","impact":"The clinic cannot model a shortened or shifted day without changing its weekly schedule or closing the full date.","key":"date-overrides-missing","last_verified":"2026-12-03T23:56:39+00:00","locations":["docs/implementation/phase00-setup.md:133","src/routes/(staff)/staff/settings/+page.server.ts:49-61","supabase/migrations/0001_clinic_configuration.sql:32-40","supabase/migrations/0005_clinic_transactions.sql:152-160"],"recommendation":"Add a dated override in the settings and scheduling functions, with tests for replacing and restoring weekly hours, branch overlap, and conflicts with saved visits.","severity":"High","status":"Open","title":"One-day branch hours are missing"},{"category":"Frontend and backend","cause":"The preview and delivery workflow is wired only to closure notices.","description":"Staff can change appointment status and reopen a branch. The matching preview and send paths for confirmation, decline, cancellation, reschedule and reopening are absent.","evidence":"The appointment actions save and redirect. The reopening function stops queued closure notices and removes the closure. The only patient delivery actions work with an existing closure and its impacts.","first_detected":"2026-12-03T23:56:39+00:00","history":[],"id":"IR-99DFDC4D92065B30","impact":"Staff cannot send the agreed bilingual updates from the app. After reopening, the app cannot offer a follow-up to eligible patients who were told about the closure.","key":"patient-notice-paths-missing","last_verified":"2026-12-03T23:56:39+00:00","locations":["docs/implementation/phase00-setup.md:137-142","docs/implementation/phase04-closures.md:7-11","src/routes/(staff)/staff/appointments/+page.server.ts:214-265","src/routes/(staff)/staff/closures/+page.server.ts:101-130","supabase/migrations/0005_clinic_transactions.sql:882-894"],"recommendation":"Extend the existing preview, send, status, and retry workflow to the missing events. Preserve the records needed to select only eligible reopening recipients.","severity":"High","status":"Open","title":"Staff cannot send several required appointment updates"},{"category":"API and database","cause":"A validation rule is enforced in the web action but missing from the other public write boundary.","description":"The database accepts public bookings with a nonblank contact even when it is invalid.","evidence":"The form service checks phone and email format. The database function granted to the anonymous role only checks that one value is nonblank, then stores it in a pending appointment.","first_detected":"2026-12-03T23:56:39+00:00","history":[{"text":"Migration 0008 adds a before insert/update trigger that normalizes the accepted phone separators, rejects invalid phone or email values and blank contacts, and stores normalized values. The 28-test write-boundary suite passed invalid phone, invalid email, blank contact and normalization cases; public booking and staff contract tests also passed.","type":"resolution"}],"id":"IR-4C82E3D83309EA0E","impact":"An unreachable patient can still hold a time that someone else could book.","key":"guest-contact-validation-database","last_verified":"2026-12-04T01:34:03+00:00","locations":["supabase/migrations/0008_write_boundaries.sql:9-47","supabase/tests/write_boundary.sql:330-420","src/lib/server/bookings.ts:45-68"],"recommendation":"Use one protected public entry point or enforce the approved contact validation wherever a guest hold can be written. Add a database-level test and assess booking abuse controls before public launch.","severity":"High","status":"Resolved","title":"Public booking validation is weaker at the database entry point"},{"category":"Backend and database","cause":"Individual settings writes do not share a conflict check against the proposed effective schedule.","description":"Changing service length, branch time zone or other booking settings can leave saved visits inconsistent with the new configuration.","evidence":"Service and offering writes update records directly with no check for affected visits. Weekly edits check whether stored appointment bounds fit the new hours, then apply new cleanup minutes without checking the new occupied intervals. The conflict response does not identify the affected visits.","first_detected":"2026-12-03T23:56:39+00:00","history":[],"id":"IR-4D1A9671E87527F3","impact":"An appointment may retain timing that no longer fits the service, cleanup buffer, or branch calendar. Staff also lack a list of bookings to resolve when weekly hours are rejected.","key":"settings-visit-conflicts","last_verified":"2026-12-03T23:56:39+00:00","locations":["docs/business-rules/br01-booking.md:14-23","src/lib/server/configuration.ts:169-185","src/lib/server/configuration.ts:284-305","src/lib/server/configuration.ts:323-348","supabase/migrations/0005_clinic_transactions.sql:945-982"],"recommendation":"Validate changes against future visits using the proposed timings in a locked transaction. Show the owner which visits need attention before saving a conflicting change.","severity":"High","status":"Open","title":"Some settings changes ignore existing visits"},{"category":"Frontend","cause":"Support for moving between branches exists below the screen but is unavailable in the normal staff workflow.","description":"The owner calendar lacks a destination branch selector when moving an appointment.","evidence":"The form always sends the current branch as a hidden value and only offers a new day and time. The server action already accepts a destination branch and the database checks the owner role.","first_detected":"2026-12-03T23:56:39+00:00","history":[],"id":"IR-3621DE33772F0ECA","impact":"Yenyen cannot move a booking between branches without staff resorting to separate operations that can lose the original reservation.","key":"owner-cross-branch-ui","last_verified":"2026-12-03T23:56:39+00:00","locations":["docs/business-rules/br01-booking.md:9-11","src/routes/(staff)/staff/appointments/+page.svelte:302-343","src/routes/(staff)/staff/appointments/+page.server.ts:231-264","supabase/migrations/0005_clinic_transactions.sql:695-701"],"recommendation":"Add an owner-only destination branch and availability picker using the existing reschedule operation. Verify a failed move leaves the original appointment intact.","severity":"Medium","status":"Open","title":"Yenyen cannot select a different branch when rescheduling"},{"category":"Frontend and backend","cause":"The public language selection is a display preference and is not linked to a saved appointment.","description":"A booking completed in Tagalog is saved without its language, and closure preview starts in English.","evidence":"The guest action and database write no language field. The closure workspace initializes one English choice for the whole preview.","first_detected":"2026-12-03T23:56:39+00:00","history":[],"id":"IR-B993B0B0ECF32E7E","impact":"Staff must guess a patient's preferred language, especially when selected patients booked in different languages.","key":"booking-language-not-stored","last_verified":"2026-12-03T23:56:39+00:00","locations":["docs/business-rules/br02-operations.md:12-15","src/routes/(public)/book/+page.server.ts:25-44","supabase/migrations/0005_clinic_transactions.sql:273-287","src/routes/(staff)/staff/closures/+page.svelte:12-15"],"recommendation":"Save the booking language with each appointment, default staff-created appointments to English, and show the patient's language in the preview before allowing an override.","severity":"Medium","status":"Open","title":"Patient updates do not start in the booking language"},{"category":"Frontend","cause":"Snapshot lifecycle is spread across separate page effects and sign-out enhancement.","description":"The schedule refresh and cleanup depend on which screen is open and whether browser enhancement runs.","evidence":"The live calendar saves a snapshot only when branch and date change. Reconnect refreshes calendar data but preserves the deduplication key for the saved snapshot. The offline view sets the saved payload before checking access. The sign-out form clears local storage only via its enhanced JavaScript callback.","first_detected":"2026-12-03T23:56:39+00:00","history":[],"id":"IR-BF5F80E8A230ACB4","impact":"A same-day view can keep an old copy, or a regular form sign-out can leave a de-identified schedule on a shared browser.","key":"offline-snapshot-access-refresh","last_verified":"2026-12-03T23:56:39+00:00","locations":["docs/implementation/phase05-offline.md:6-10","src/routes/(staff)/staff/appointments/+page.svelte:91-124","src/lib/features/calendar/OfflineSchedule.svelte:42-70","src/routes/(staff)/staff/+layout.svelte:57-64","src/routes/(staff)/staff/logout/+server.ts:4-10"],"recommendation":"Use a shared lifecycle for revalidation and clearing, including sign-out and reconnect. Hide stored data during online authorization and test that concurrent refreshes cannot restore cleared data.","severity":"Medium","status":"Open","title":"Saved schedules can stay stale after reconnect or sign-out"},{"category":"Backend","cause":"The protected change and its accompanying audit record do not share a transaction.","description":"Branch, service and offering edits write the settings first and create the audit record in a separate request.","evidence":"The first request commits before the audit insert runs. If the audit insert fails, the result becomes an error even though the settings already changed. Repeating a new service submission can insert another service.","first_detected":"2026-12-03T23:56:39+00:00","history":[],"id":"IR-12B84FD9C65787A6","impact":"The owner can see a failure message after a successful mutation, with missing audit history or duplicate records after a retry.","key":"configuration-write-audit-split","last_verified":"2026-12-03T23:56:39+00:00","locations":["src/lib/server/configuration.ts:171-189","src/lib/server/configuration.ts:289-308","src/lib/server/configuration.ts:327-351","src/lib/server/configuration.ts:365-381","docs/implementation/phase00-setup.md:147"],"recommendation":"Commit the settings change and its audit row together. Reuse the same operation identifier across retries of one save.","severity":"Medium","status":"Open","title":"A settings save can report failure after committing the change"},{"category":"Frontend performance","cause":"The worker's installation cache is broader than the approved public and offline routes.","description":"The public booking route is separate, but browser installation of the offline worker requests all built assets, including the staff calendar bundle.","evidence":"The worker calls cache.addAll with every immutable asset on install. The local build contains separate public and staff chunks, including a 234.80 kB staff appointment chunk. The current bundle test checks page-side request names and entry presence; it does not assert which worker fetches occur.","first_detected":"2026-12-03T23:56:39+00:00","history":[],"id":"IR-5A97A0EBB3A92CC9","impact":"First-visit users may download and store staff code they never use. The zero-staff-download acceptance check is incomplete.","key":"staff-assets-precache","last_verified":"2026-12-03T23:56:39+00:00","locations":["src/service-worker.ts:9-29","docs/implementation/phase00-setup.md:168","tests/e2e/public-bundle.spec.ts:33-68"],"recommendation":"Limit installation caching to the assets needed for approved offline pages and measure initial network requests from both the page and its service worker.","severity":"Medium","status":"Open","title":"The service worker fetches staff code on the public site"},{"category":"API and backend","cause":"The database has replay support but the application generates identifiers after receiving each attempt.","description":"A second submission of a staff appointment action is treated as a different operation.","evidence":"The page action generates a fresh request ID for create, reschedule and status changes. Database replay requires the original key.","first_detected":"2026-12-03T23:56:39+00:00","history":[],"id":"IR-53B554CEC1DBFAA3","impact":"A response lost after saving can make a retry look like a new action or a scheduling conflict. A repeated reschedule can create another audit event and owner SMS intent.","key":"calendar-actions-replay","last_verified":"2026-12-03T23:56:39+00:00","locations":["docs/implementation/phase04-closures.md:35-38","src/routes/(staff)/staff/appointments/+page.server.ts:183-201","src/routes/(staff)/staff/appointments/+page.server.ts:253-260","src/routes/(staff)/staff/appointments/+page.server.ts:289-298","supabase/migrations/0005_clinic_transactions.sql:5-36"],"recommendation":"Create a request ID for the form intent and reuse it until the details change. Test retries after successful writes whose response was interrupted.","severity":"Medium","status":"Open","title":"Staff appointment writes lose the original request key on retry"},{"category":"API and deployment","cause":"The app and Vercel gates protect the web deployment, while the data API has separate access rules.","description":"The private demo's app gate covers pages and actions, but the Supabase Data API has separate access rules. Migration 0009 adds a dormant demo boundary, but the hosted demo project has not been configured or verified.","evidence":"The SvelteKit hook consults the demo allowlist. Migration 0009 adds public.demo_settings, public.demo_allowed_users, demo-aware staff helpers, configuration policies, and guards in get_available_slots and request_guest_appointment. The boundary is off by default. On the local stack, 22 pgTAP checks proved anonymous and unlisted access denial and allowed-user booking; the local Data API returned [] for an anonymous branch read and 401 for an anonymous booking while enabled, then normal rows after disabling. The hosted demo project was not available, so its allowlist, switch and real-account checks remain unverified.","first_detected":"2026-12-03T23:56:39+00:00","history":[{"text":"The SvelteKit hook consults the demo allowlist. The Supabase policies allow anonymous clinic configuration reads and public booking functions, and the browser calendar client uses a publishable key. No demo-specific database restrictions are in the repository.","type":"prior observation"}],"id":"IR-AE3CAE81FD7D5BA2","impact":"A private deployment cannot rely on these gates alone to limit all access to demo records and booking operations.","key":"demo-allowlist-application-only","last_verified":"2026-12-03T23:56:39+00:00","locations":["supabase/migrations/0009_demo_boundary.sql:1-430","supabase/tests/demo_boundary.sql:1-340","scripts/verify-demo-boundary.mjs:1-240","docs/implementation/phase06-demo.md:29-58","src/lib/server/auth.ts:95-114","src/lib/features/calendar/calendar-realtime.ts:1-6","supabase/migrations/0001_clinic_configuration.sql:140-166","supabase/migrations/0005_clinic_transactions.sql:1006-1009"],"recommendation":"Enable the boundary in the separate demo project, add the two approved auth user IDs, keep DEMO_ALLOWED_USER_IDS in sync, and run npm run verify:demo plus the private-demo browser check with the two real accounts before sharing.","severity":"High","status":"Needs Verification","title":"Private demo access is enforced only by the app"},{"category":"Documentation tooling","cause":"Both tools assume ownership of the same generated Markdown file.","description":"The documentation updater includes the canonical implementation review in its generated-reference scan.","evidence":"After the report writer saved its first run, the normal check exited 1 and named only docs/review/implementation-review.md. The sync appends a reference block to Markdown without one. The review writer validates exact content before loading history. A one-time filtered sync refreshed the other generated references and left the report intact.","first_detected":"2026-12-03T23:58:20+00:00","history":[{"text":"Added an explicit excludedDocuments set for docs/review/implementation-review.md and the writer pending file in scripts/sync-docs.mjs. A new test seeds a report with its machine-readable marker, runs the sync and check modes, and asserts the report stays byte-identical with no docs-sync markers. Fresh results: node --test scripts/sync-docs.test.mjs 4/4 passed; node scripts/sync-docs.mjs --check reported Documentation is in sync; report.py read returned the same revision before and after the sync.","type":"resolution"}],"id":"IR-012410F78F884382","impact":"The documentation check fails after saving a healthy report. Running the updater in write mode would change the report format and block future review updates.","key":"docs-sync-rewrites-canonical-review","last_verified":"2026-12-04T00:20:02+00:00","locations":["scripts/sync-docs.mjs:5-13","scripts/sync-docs.mjs:181-185","scripts/sync-docs.test.mjs:80-97"],"recommendation":"Exclude the canonical review report from documentation sync and add a focused test. Until then, keep the normal sync in check-only mode.","severity":"Medium","status":"Resolved","title":"Documentation sync would overwrite the review writer's report format"}],"history":[{"branch":"develop","commit":"15fbfab","coverage":["Demo database boundary - allowlist and settings tables, staff helper guards, public configuration policies, availability and guest booking functions, service-role behavior, and normal local flows with the boundary off."],"id":"38f685d9-da49-4541-9ee4-ecf9555a5d01","limitations":["The hosted demo project was not available, so the boundary was not enabled or tested there. Run npm run verify:demo and the private-demo browser check with the two real accounts before sharing.","The local clinic seed was already empty; the verification used isolated fixtures and temporary accounts, all removed after the run."],"mode":"verify","outcome":"partial","priorities":["Enable the demo boundary in the separate demo Supabase project, add the two approved auth user IDs, and run the hosted verification before sharing."],"scope":"Batch 2B private demo database boundary (IR-AE3CAE81FD7D5BA2) on the local Supabase stack; hosted demo project unavailable.","skills":["supabase-postgres-best-practices - applied RLS, security-definer and privilege guidance.","implementation-review - updated the canonical report with the bundled writer."],"summary":"Added a dormant demo database boundary, proved anonymous and unlisted denial locally through pgTAP and the Data API, and added a hosted verification script and release steps. The hosted demo project still needs its allowlist, boundary switch and real-account checks.","timestamp":"2026-12-04T02:22:15+00:00","validation":["supabase migration up --local - applied 0009_demo_boundary.sql.","supabase test db --local - 183 passed across 7 files, including 22 new demo-boundary checks.","Local Data API - anonymous branch read returned [] and anonymous booking returned 401 after enabling the boundary; normal reads returned after disabling it.","npm run verify:demo against the local stack with temporary allowed and denied accounts - 10 passed, 0 failed; temporary users and clinic data removed.","npm test - 96 passed across 13 files.","npx playwright test - 45 passed, 9 hosted-demo cases skipped.","npm run check, npm run lint, npm run format:check and npm run build - passed.","node scripts/sync-docs.mjs --check - Documentation is in sync."],"worktree":"leidi-buds-v2"},{"branch":"develop","commit":"15fbfabc023315093659833a24b8b6354cee3f64","coverage":["Booking and closure write permissions, contact validation, closure notice queueing, concurrent sends, cancelled/moved/started visits, reopen-while-queued, Messenger follow-up, and normal public and staff screens."],"id":"e671d2a5-053e-4287-bdde-85281a6e1d2e","limitations":["Local fake data and simulated delivery only; no hosted demo or live provider was used. IR-AE3CAE81FD7D5BA2 remains open for Batch 2B.","The unique index was added after confirming no existing duplicate closure notices in the local database; a deployment must repeat that check before applying the migration."],"mode":"verify","outcome":"complete","priorities":["Approve and run Batch 2B (private demo database boundary), then Batch 3 appointment move/retry, Batch 4 settings/date hours, Batch 5 patient messages/language, Batch 6 offline/PWA."],"scope":"Batch 2A booking and closure database safeguards on the isolated local Supabase stack.","skills":["supabase-postgres-best-practices - applied privilege, constraint and advisory-lock guidance.","implementation-review - updated the canonical report with the bundled writer."],"summary":"Closed direct booking and closure write paths, validated patient contacts in the database, and made closure notices unique and eligibility-checked at send time. Verified overlapping sends, cancelled/moved/started visits, reopen-while-queued, uncertain outcomes, and normal booking and closure screens.","timestamp":"2026-12-04T01:34:03+00:00","validation":["supabase migration up --local - applied 0008_write_boundaries.sql.","Duplicate pre-check - 0 duplicate closure-notice groups and 0 patient notices before adding the unique index.","supabase test db --local - 161 passed across 6 files, including 28 new write-boundary tests.","npm test - 96 passed across 13 files.","npx playwright test - 45 passed and 9 hosted-demo cases skipped across Chromium, mobile Chrome and mobile Safari.","npm run check, npm run lint, npm run format:check and npm run build - passed.","Offline mobile-Safari rerun - 6/6 passed after the test helper was fixed to create the same IndexedDB store when it opens first."],"worktree":"leidi-buds-v2"},{"branch":"develop","commit":"15fbfabc023315093659833a24b8b6354cee3f64","coverage":["Documentation sync exclusion and report writer compatibility."],"id":"0e29aba7-41a9-4d68-95c0-08ca0facaf9c","limitations":["This targeted verification covers documentation tooling only; the other 14 findings were rechecked but unchanged in this run."],"mode":"verify","outcome":"complete","priorities":["Proceed with the approved database safeguards, private demo access, and closure message batch."],"scope":"Documentation sync tooling after fixing IR-012410F78F884382.","skills":["implementation-review — read the canonical report with the bundled writer before updating it."],"summary":"Excluded the canonical implementation review report from documentation sync, added a focused regression test, and verified the normal sync check and report writer.","timestamp":"2026-12-04T00:20:02+00:00","validation":["node --test scripts/sync-docs.test.mjs — 4 passed, including the new review-report exclusion case.","node scripts/sync-docs.mjs — refreshed 15 documented files without changing docs/review/implementation-review.md.","node scripts/sync-docs.mjs --check — passed with Documentation is in sync.","report.py read — returned the same report revision before and after the sync run."],"worktree":"leidi-buds-v2"},{"branch":"develop","commit":"15fbfabc023315093659833a24b8b6354cee3f64","coverage":["Frontend — public home and booking, language selection, form feedback, staff sign-in and password setup, calendar and settings, closures and delivery results, offline snapshot storage, service worker cache and build separation.","API — guest form action, availability, staff calendar and realtime, snapshot, and signed delivery receipt. Traced input, authorization, status handling and response caching.","Database — seven migrations, seed/configuration, row access and write grants, appointment constraints, schedule locks, closure and reopening logic, realtime payloads, delivery claims and owner alert intents.","Backend — staff account setup and recovery, booking validation and replay, scheduling and configuration conflict checks, closure recipient selection, simulated dispatch and retries, receipt state transitions and audit writes.","Build, test and release inputs — pinned Node and npm dependencies, Vite adapters, Playwright configuration, local Supabase, demo configuration and launch approvals.","Documentation tooling — checked the new guides, generated references and report writer integration."],"id":"9b318f51-cf29-45d2-b4bb-ecd9a9f1d824","limitations":["Findings are source-confirmed unless a validation item also names a runtime check. Existing tests cover expected paths. Separate targeted regression tests would be needed to confirm each fix.","Hosted demo access, physical Android and iPhone installation, screen-reader behavior, live messaging, production recovery and clinic approvals were outside the verified local environment.","Live delivery is intentionally gated. The current closure sender uses the simulator. Owner SMS intents are recorded by the database, and this review did not verify dispatch through a live provider.","External dependency advisories were outside the local review. No data was sent to a live provider or hosted demo.","Application changes were already present in the working tree. Review findings remain open for a separately authorized implementation pass.","The documentation updater and report writer conflict over the same file. The new guides document the check-only workflow until the updater is fixed."],"mode":"codebase follow-up","outcome":"complete","priorities":["Enforce business and audit rules at the database boundary and verify the private demo's data access separately from Vercel page protection.","Prevent duplicate closure sends and recheck recipient eligibility when staff confirm a send.","Complete one-day hours and conflict checks, cross-branch move controls, and the approved patient message paths before clinic launch.","Exclude the review report from documentation sync before using the updater in write mode."],"scope":"Whole Leidi Bud Dentals v2 working tree on develop, including untracked implementation and tests. No comparison base was requested. Generated outputs, installed dependencies and the canonical report were excluded from source review. Build outputs were inspected for bundle evidence.","skills":["implementation-review — invoked for the whole checkout and canonical report.","verification-before-completion — guidance for fresh evidence and reporting limitations.","code-review — guidance for separate standards and specification checks. The fixed-base diff workflow was skipped because this is a working-tree codebase review.","frontend-design — read-only guidance for controls, labels, feedback and mobile layout.","supabase-postgres-best-practices — guidance for write privileges and transaction locks.","agent-browser — used in a separate browser session to inspect the public booking form."],"summary":"Reviewed the public and staff screens, API endpoints, PostgreSQL migrations, and server-side workflows against the approved scheduling and clinic rules. Fix the table-write permissions and closure delivery protections before sharing the demo. Finish date-specific hours, settings conflict checks and missing patient notices before opening public booking. A final integration check also found that the documentation updater claims the review report. The report remains readable by its own writer.","timestamp":"2026-12-03T23:58:20+00:00","validation":["npm run check — passed with 0 Svelte errors and 0 warnings.","npm run lint — passed. npm run format:check — passed after formatting the new README.","npm run build — passed using the local Node adapter. The emitted service worker contains the staff appointment route chunk, measured at 234,801 bytes before compression.","npm test — 93 passed across 13 files with local Supabase and simulated messaging, including 66 unit checks.","supabase test db — 133 passed across 5 files using the existing local test stack.","node --test scripts/sync-docs.test.mjs — 3 passed. The final standard sync check exits 1 and flags the review report only. A one-time filtered run refreshed 15 generated reference blocks and preserved the report.","Agent-browser on local /book — inspected the booking form. The default axe scan applied 44 rules with 0 violations or incomplete checks. The prior tagged scan applied no rules.","git diff --no-ext-diff --no-textconv --check — passed for tracked changes. Checked all 23 relative links across the three new guides.","npm run test:e2e — 45 passed and 9 hosted-demo cases skipped across desktop Chromium, mobile Chrome emulation, and mobile Safari emulation. A first run stopped at a Vite preview lock; the retry passed after closing the temporary preview."],"worktree":"leidi-buds-v2"},{"branch":"develop","commit":"15fbfabc023315093659833a24b8b6354cee3f64","coverage":["Frontend — public home and booking, language selection, form feedback, staff sign-in and password setup, calendar and settings, closures and delivery results, offline snapshot storage, service worker cache and build separation.","API — guest form action, availability, staff calendar and realtime, snapshot, and signed delivery receipt. Traced input, authorization, status handling and response caching.","Database — seven migrations, seed/configuration, row access and write grants, appointment constraints, schedule locks, closure and reopening logic, realtime payloads, delivery claims and owner alert intents.","Backend — staff account setup and recovery, booking validation and replay, scheduling and configuration conflict checks, closure recipient selection, simulated dispatch and retries, receipt state transitions and audit writes.","Build, test and release inputs — pinned Node and npm dependencies, Vite adapters, Playwright configuration, local Supabase, demo configuration and launch approvals."],"id":"f73300c0-f552-41d4-b24f-3dbc30fe7c00","limitations":["Findings are source-confirmed unless a validation item also names a runtime check. Existing tests cover expected paths. Separate targeted regression tests would be needed to confirm each fix.","Hosted demo access, physical Android and iPhone installation, screen-reader behavior, live messaging, production recovery and clinic approvals were outside the verified local environment.","Live delivery is intentionally gated. The current closure sender uses the simulator. Owner SMS intents are recorded by the database, and this review did not verify dispatch through a live provider.","External dependency advisories were outside the local review. No data was sent to a live provider or hosted demo.","Application changes were already present in the working tree. Review findings remain open for a separately authorized implementation pass."],"mode":"codebase","outcome":"complete","priorities":["Enforce business and audit rules at the database boundary and verify the private demo's data access separately from Vercel page protection.","Prevent duplicate closure sends and recheck recipient eligibility when staff confirm a send.","Complete one-day hours and conflict checks, cross-branch move controls, and the approved patient message paths before clinic launch."],"scope":"Whole Leidi Bud Dentals v2 working tree on develop, including untracked implementation and tests. No comparison base was requested. Generated outputs, installed dependencies and the canonical report were excluded from source review. Build outputs were inspected for bundle evidence.","skills":["implementation-review — invoked for the whole checkout and canonical report.","verification-before-completion — guidance for fresh evidence and reporting limitations.","code-review — guidance for separate standards and specification checks. The fixed-base diff workflow was skipped because this is a working-tree codebase review.","frontend-design — read-only guidance for controls, labels, feedback and mobile layout.","supabase-postgres-best-practices — guidance for write privileges and transaction locks.","agent-browser — used in a separate browser session to inspect the public booking form."],"summary":"Reviewed the public and staff screens, API endpoints, PostgreSQL migrations, and server-side workflows against the approved scheduling and clinic rules. Fix the table-write permissions and closure delivery protections before sharing the demo. Finish date-specific hours, settings conflict checks and missing patient notices before opening public booking.","timestamp":"2026-12-03T23:56:39+00:00","validation":["npm run check — passed with 0 Svelte errors and 0 warnings.","npm run lint — passed. npm run format:check — passed after formatting the new README.","npm run build — passed using the local Node adapter. The emitted service worker contains the staff appointment route chunk, measured at 234,801 bytes before compression.","npm test — 93 passed across 13 files with local Supabase and simulated messaging, including 66 unit checks.","supabase test db — 133 passed across 5 files using the existing local test stack.","node scripts/sync-docs.mjs --check — passed after refreshing 15 generated reference blocks affected by adding AGENTS.md. node --test scripts/sync-docs.test.mjs — 3 passed.","Agent-browser on local /book — inspected the booking form. The default axe scan applied 44 rules with 0 violations or incomplete checks. The prior tagged scan applied no rules.","git diff --no-ext-diff --no-textconv --check — passed for tracked changes. Checked all 21 relative links across the three new guides.","npm run test:e2e — 45 passed and 9 hosted-demo cases skipped across desktop Chromium, mobile Chrome emulation, and mobile Safari emulation. A first run stopped at a Vite preview lock; the retry passed after closing the temporary preview."],"worktree":"leidi-buds-v2"}]}
-->
