# Phase 00: Setup

Start from a clean checkout and prepare the project for local development. This phase covers the agreed product scope and work order. Approved clinic rules are in [business rules](../business-rules/br04-index.md).

## Work

- Create the SvelteKit and TypeScript app, pin the supported Node version, and define npm scripts.
- Configure type checking, linting, formatting, unit tests, and browser tests.
- Keep development, private demo, and future live settings separate. Default to fake data and simulated messages.
- Follow the [project architecture](../architecture.md) and [technology choices](../techstack.md).

## Complete when

The app starts locally, checks run, and fake mode cannot send live messages.

## Next

Continue to [Phase 01: Foundation](phase01-foundation.md).


## Feature requirements and acceptance checks

# Feature Specification: Clinic Booking v2

**Feature**: `001-clinic-booking-v2`  
**Created**: 2026-12-02  
**Status**: Specified for design and review  
**Input**: Fresh patient booking and staff workflows for Leidi Bud Dentals, with two initial branches, closures, communications and limited offline use.

Approved clinic decisions live in the [business rules](../business-rules/br04-index.md). This specification describes testable outcomes and links to the owning rule for each area.

## Clarifications

### Session 2026-12-02

- Q: How does a public appointment get confirmed? → A: A guest request holds the time while staff review it. Patients cancel by contacting staff.
- Q: How are visits timed? → A: One visit per branch at a time, with service-specific duration and clinic-configured start spacing and cleanup. Branch hours cannot overlap while Yenyen is the sole dentist.
- Q: What happens when a branch closes? → A: Block new bookings and flag affected visits. Staff select some or all patients and send text or email notices, or record manual Messenger follow-up.
- Q: Who has staff access and how do they first sign in? → A: Yenyen manages every branch and creates staff accounts. Assigned staff must replace their temporary password before seeing clinic records.
- Q: What works on the phone offline and in each language? → A: Save public pages and a dated staff schedule without patient details. Use a public English ↔ Tagalog toggle with clinic-reviewed wording. Writes and sending require a connection. (Updated 2026-12-23: the toggle is now a language menu with a first-visit prompt, FR-014.)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Request a visit (Priority: P1)

A patient chooses branch, service, day and time, provides contact details, and receives a pending reference.

**Why this priority**: Patients need a reliable way to request care.

**Independent test**: Use two active test branches and a configured service. Two guests submit for one time. Exactly one receives a pending reference, and the other sees a choice of refreshed times.

**Acceptance scenarios**

1. **Given** an open time, **when** a guest submits valid contact details, **then** the request is pending with a held time and a reference.
2. **Given** a filled form, **when** the patient changes language, **then** the labels and feedback switch and valid values remain.
3. **Given** a newly closed date or a time just taken, **when** a guest submits, **then** the app explains what changed and offers refreshed availability without creating an invalid booking.
4. **Given** the same submission is retried after a lost response, **when** its content is unchanged, **then** the same reference is returned.

### User Story 2 - Run the clinic calendar (Priority: P1)

Yenyen manages staff and timing. Signed-in clinic staff view the assigned calendar and manage bookings.

**Why this priority**: Requests need staff review and branch boundaries.

**Independent test**: Yenyen creates a branch-assigned account. It cannot read clinic records before changing its password or access the other branch afterward. Two authorized sessions see a saved calendar change.

**Acceptance scenarios**

1. A new staff member uses the temporary password and must set a private password before opening the staff calendar.
2. Staff-created visits start confirmed. Staff confirm or decline pending requests, cancel visits for patient or clinic reasons, and reschedule within their permissions. An unavailable replacement time leaves the original hold intact.
3. Yenyen can configure multiple branches, branch service availability, service lengths, hours, start spacing and cleanup. Conflicting branch hours are rejected in the sole-dentist setup.
4. An authorized connected calendar reflects a saved appointment or closure change. Reconnect and manual refresh reconcile a missed update.

### User Story 3 - Close a branch and contact patients (Priority: P1)

Staff schedule today's or a future closure, see affected appointments and contact the intended recipients. Yenyen receives text alerts about important events.

**Why this priority**: Patients need prompt, accurate closure information.

**Independent test**: Close a branch that has pending and confirmed visits. Select some affected appointments, send via simulated delivery, and retry only a known failed message.

**Acceptance scenarios**

1. Saving a closure blocks bookings for the branch's local date and flags pending and confirmed visits that have not started. It does not cancel them or affect another branch.
2. Staff see the recipient count and message preview for some or all affected visits, and confirm a selected SMS or email send. Each recipient has a separate result.
3. Staff can copy prepared Messenger text and record their own completed follow-up. Unavailable contact details are visible in the recipient result.
4. A failed delivery is visible and can be retried safely. An uncertain provider outcome needs verification. A failure of the owner alert does not generate a new owner alert.
5. After a new public request, cancellation, reschedule, closure, or failed patient closure notice, the app records one owner SMS per event without putting sensitive patient details in the alert.

### User Story 4 - Install and view while offline (Priority: P2)

A patient or staff member opens the installed website on Android or iPhone. Staff can see when a limited saved schedule was last refreshed.

**Why this priority**: Useful information stays available when clinic internet drops.

**Independent test**: Install on each platform, view approved pages and a limited staff schedule online, disconnect, then reopen and reconnect.

**Acceptance scenarios**

1. After a first connected visit and saving approved content, public clinic information can reopen offline. A first visit without saved content explains that a connection is required.
2. Authorized staff see dates, times, branch and booking status with the last refresh time, without names or contact details.
3. Booking, updates, closures and sending require internet. Sign-out or a known access change removes saved staff information from that session.

### User Story 5 - Evaluate v2 privately (Priority: P1)

Yenyen and the developer try the app using fake records on a private deployment. The clinic chooses live hosting only after review.

**Why this priority**: The client wants to evaluate the planned free hosting without starting live clinic operations.

**Independent test**: Both testers sign in and complete a simulated closure. An anonymous visitor and an uninvited signed-in account cannot open demo pages or invoke actions.

**Acceptance scenarios**

1. The production test URL and any deployment aliases restrict access to the two authorized testers.
2. Test content and messages stay within the demo. V2 starts with no patient appointments and is filled only with fake test records during evaluation.
3. Live release requires the clinic's decision on hosting, real data, delivery providers, and outstanding v1 visits.

### Edge Cases

- Two submissions for one time, repeated submits with changed content, and a closure racing a booking must produce a consistent result.
- Use the branch's approved local time to determine availability and the closure date. An appointment must fit inside open, unblocked time including cleanup.
- Invalid contact details, missing contact channels, changed recipient selection, and provider timeouts need understandable outcomes without duplicate sends.
- If a session expires or branch access changes, a live calendar refresh must apply current access. Logout and known access changes clear saved staff snapshots.
- An unavailable database must produce a temporary failure and no confirmation. An unavailable messaging provider cannot undo a saved appointment or closure.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001** The public site MUST show configured branches, bookable services and currently available times. Public availability MUST exclude patient details.
- **FR-002** Guests MUST be able to request an available future time from today through 60 days ahead using branch local time. They MUST provide a name and at least one valid phone number or email address. The request starts pending, holds the time, and returns a reference. If still pending when the visit starts, it becomes expired and releases the time. Repeating the same submission MUST return the original result.
- **FR-003** Availability MUST respect service length, clinic-controlled start spacing and cleanup, opening hours, closures, active holds and the branch capacity rule. Booking and closure changes MUST remain consistent under concurrent requests.
- **FR-004** The owner MUST be able to configure weekly and date-specific branch hours, breaks, services and online service availability, service lengths by branch, start spacing and cleanup. Date-specific hours replace the weekly schedule for that date, and removing them restores weekly hours. Schedule changes that conflict with saved visits MUST wait until staff resolve the conflicts. Branch hours MUST prevent simultaneous operations while Yenyen is the sole dentist.
- **FR-005** Yenyen MUST be able to create staff accounts with a temporary password and branch assignments. Staff MUST replace that password before any protected clinic data or actions are available.
- **FR-006** The owner MUST have access across branches. Other staff MUST be restricted to assigned branches for protected reads and writes.
- **FR-007** Authorized staff MUST be able to view bookings in the calendar and notice saved changes while connected, with refresh and reconnect recovery.
- **FR-008** Authorized staff MUST be able to create confirmed staff appointments, confirm or decline pending requests, cancel future visits for patient or clinic reasons, and reschedule. Only the owner may move a visit across branches. Conflict on the new time MUST preserve the original reservation.
- **FR-009** Assigned staff MUST be able to close their branch on the current or a future local date. The branch MUST stop accepting new bookings for that date and flag pending and confirmed visits that have not started without cancelling them. Only the owner may reopen a date.
- **FR-010** Staff MUST be able to preview and send patient SMS or email for closures, reopenings, confirmations, declines, cancellations and reschedules, one channel at a time. Missing contacts and delivery results MUST be visible for each selected recipient and channel.
- **FR-011** Staff MUST be able to prepare and record manual Messenger follow-up for selected affected appointments.
- **FR-012** A new public request, cancellation, reschedule, closure or failed patient closure notice MUST create an SMS intent for Yenyen without patient-identifying content.
- **FR-013** Notices MUST survive a temporary failure. Staff MUST distinguish known failure, uncertain outcome and successful delivery, and confirmed successful sends MUST be excluded from retries.
- **FR-014** The public site MUST offer English and Tagalog through a language menu, ask for the language on a first visit and default to English, using clinic-reviewed wording for navigation, clinic information, booking, errors and confirmation. Switching MUST preserve valid booking input.
- **FR-015** The app MUST be installable from Safari on iPhone and Chrome on Android and support keyboard access, visible focus, labeled forms and text status feedback.
- **FR-016** Offline use MUST allow approved saved clinic pages and a dated, read-only staff schedule with no patient identity or contact details. Account sign-out and known access changes MUST clear saved staff data. All booking changes, closures and sending MUST require connectivity.
- **FR-017** The private demo MUST be limited to the developer and Yenyen, use fake records and simulate outbound delivery. V2 MUST have an independent data environment and start without patient appointments. Before public v2 booking opens, v1 booking MUST be shut down and outstanding promised visits manually reserved in v2.
- **FR-018** The system MUST record who made important staff, booking, closure and delivery changes without logging secrets, message bodies or contact details in technical logs.
- **FR-019** The live release MUST require clinic approval of hosting, handling of patient data, message providers and SMS spending, recovery verification, and confirmation that already-promised v1 visits are accounted for.

### Key Entities

- **Branch and hours** describe where and when care is available and which services can be booked.
- **Service** describes visit duration and the public service label.
- **Staff member and branch assignment** describe identity, password-change gate and branch scope.
- **Appointment** holds a branch time and the minimum contact information needed for follow-up.
- **Closure and impact** capture a blocked branch day and the affected appointments.
- **Notification and audit event** capture delivery status and the history of important changes.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001** In every competing-request and closure-race case in the validation suite, no overlapping active booking is saved and no new booking is accepted after a closure takes effect.
- **SC-002** In every signed-out, wrong-branch or unchanged-temporary-password test, zero protected clinic records are disclosed or changed.
- **SC-003** For a closure test with multiple recipients and a simulated failure, all selected recipients have a visible outcome, zero unselected recipients are sent a message, and successful messages are sent exactly once.
- **SC-004** On one Android Chrome device and one iPhone Safari device, the installed app reopens visited approved content offline. Inspection finds no patient identity in persistent offline storage, and offline submissions create zero bookings.
- **SC-005** The full public booking flow can be completed in both English and Tagalog, with all required labels, errors and confirmation copy present in each language and no loss of valid input on language change.
- **SC-006** In a production demo build, opening and submitting the public booking flow loads zero staff calendar scripts. Test the initial entry, route navigation and completion.
- **SC-007** The two allowed testers can use the private demo. All anonymous and uninvited access cases are denied, and zero live patient messages are sent.

## Assumptions

- Branch identities, hours, durations, start spacing, cleanup, public contact details and reviewed content are clinic-supplied configuration. Fake values are used in tests until approved.
- Staff-created appointments start confirmed. Guest requests start pending and become expired at their start time if staff have not acted.
- The first release is for scheduling and appointment contact. Clinical records, billing, patient accounts, automated Messenger sends and public integrations are outside feature scope.
- A live SMS can reach a phone without internet when its carrier provides SMS service. Provider acceptance and handset delivery can differ.
- The private evaluation uses separate credentials and test records. The scope does not authorize changes to v1 or migration of its data.

## Architecture and design decisions

# Implementation Plan: Clinic Booking v2

**Feature selector**: `001-clinic-booking-v2` | **Date**: 2026-12-02 | **Spec**: [Clinic Booking v2](phase00-setup.md#feature-requirements-and-acceptance-checks)  
**Input**: [Project guides](../README.md) and approved clinic decisions.

## Summary

Deliver one website for public booking and clinic operations. PostgreSQL is the authority on open times and scheduling conflicts. SvelteKit provides the public and staff flows, and Supabase Realtime signals when authorized staff data should refresh.

## Technical Context

| Area | Choice |
| --- | --- |
| Language and app | TypeScript, SvelteKit, Vite, npm, supported Node.js LTS, Vercel adapter |
| Persistence and identity | Supabase Free PostgreSQL, SQL migrations, Supabase Auth with server sessions and protected branch access |
| UI structure | Route-separated public and staff features, shared components, separate CSS Modules and shared CSS |
| Offline | App manifest and service worker. A separate limited schedule snapshot is stored locally with its branch and refresh time. |
| Testing | Svelte check, ESLint, Prettier, Vitest, pgTAP and concurrent SQL integration checks, Playwright, Android Chrome and iPhone Safari smoke tests |
| Performance goal | No staff calendar scripts in public booking entry, navigation or submission. Check against the production build. |
| Scale | Two configured launch branches with additional branches supported by configuration. Confirm actual service and scheduling values before public bookings. |
| Environments | Separate demo and future live projects and credentials. Private evaluation uses fake data and simulated delivery. |

## Constitution Check

| Principle | Design check |
| --- | --- |
| I. Approved intent | Spec records clinic choices and excludes v1 changes. This workflow ends after analysis. |
| II. One maintainable app | Same-app form actions, small shared UI, distinct staff/public routes and server-only business logic. |
| III. Data and integrity | Check role and branch on each action. Test protected records, database races, safe retries and offline storage. |
| IV. Usable journeys | Review both public languages and test keyboard, mobile, install and limited offline behavior. |
| V. Evidence | Record actual check results and screenshots or traces where useful. Review parity across spec, tasks and contracts. |

Post-design check: each principle has a planned verification in [Phase 07](phase07-launch.md). [Phase 00](phase00-setup.md) records design choices and release-only decisions. Approved clinic behavior is owned by the [business rules](../business-rules/br04-index.md).

## Project Structure

### Documentation (this feature)

```text
The implementation sequence is documented in the numbered phase files in this folder.
```

### Source Code (repository root)

Use the [architecture folder map](../architecture.md). Keep routes thin. Place private domain logic under `src/lib/server/`, localized public code under `src/lib/features/`, database changes in `supabase/migrations/`, and tests in `tests/` and `supabase/tests/`.

## Delivery sequence

1. Establish the project and test harness, authorized sessions, database access, timing configuration and shared booking invariants.
2. Deliver guest booking and localized public screens, then staff accounts and calendar management.
3. Deliver closures and recipient follow-up, then the offline schedule and installation flow.
4. Verify the private demo and prepare live release approvals. No live deployment task may run without authorization.

## Complexity Tracking

Use one application and one database. A durable message intent is necessary because an outside provider can fail independently of a committed booking. A distinct offline snapshot is necessary to keep patient records out of persistent browser storage. Both can be tested independently through their documented interfaces.

# Research decisions

| Decision | Why | Alternative considered |
| --- | --- | --- |
| Combine the public and staff app in SvelteKit with the Vercel adapter. Use same-app actions and server endpoints. | Booking rules and tests stay shared, and staff code can be loaded separately. [SvelteKit structure](https://svelte.dev/docs/kit/project-structure) · [Vercel adapter](https://vercel.com/docs/frameworks/full-stack/sveltekit) | Separate deployments and a public integration API would add interfaces and approvals outside v2 scope. |
| Use a PostgreSQL exclusion constraint for overlapping active holds and transactions with ordered locks for booking and closures. | The database can stop simultaneous writers even if they read availability at the same time. A shared lock orders closure and booking changes. [Range exclusion](https://www.postgresql.org/docs/current/rangetypes.html#RANGETYPES-CONSTRAINT) · [Advisory locks](https://www.postgresql.org/docs/current/explicit-locking.html#ADVISORY-LOCKS) | Checking only in application code leaves a race between reading and writing. |
| Keep branch access in database policies and recheck it in app server sessions. | A staff member needs the correct current branch and completed password change for access. Restrict administrative credentials to the server. [Supabase SSR](https://supabase.com/docs/guides/auth/server-side/creating-a-client?framework=sveltekit&queryGroups=framework) · [Row access policies](https://supabase.com/docs/guides/database/postgres/row-level-security) | Screen-only restrictions cannot protect direct requests. |
| Send a private branch-scoped Realtime refresh signal and fetch current data through authorized reads. | A missed signal can be recovered on reconnect. A stale subscription never receives patient records. Keep the signal best-effort after commit. [Supabase Broadcast](https://supabase.com/docs/guides/realtime/broadcast#broadcast-from-the-database) | Streaming full appointment rows exposes unnecessary information and increases client coupling. |
| Cache a narrow public allowlist and a separate de-identified schedule snapshot. | The clinic asked for limited offline viewing and private records stay outside disk caches. [SvelteKit service workers](https://svelte.dev/docs/kit/service-workers) | Full offline sync would add conflict handling and retain more data than the clinic needs. |
| Save delivery intent with the triggering transaction and process it after commit. | This preserves notices when a provider fails and lets staff see what needs attention. Use repeated-request protection and a stable delivery identifier. | Direct provider calls inside the booking transaction can send for uncommitted changes or duplicate messages. |
| Use Vercel Authentication across all demo deployments with exactly the developer and Yenyen. | Standard protection leaves production domains open. Verify the external access grant and every reachable URL before sharing. [Protection scopes](https://vercel.com/docs/deployment-protection#all-deployments) · [Hobby limits](https://vercel.com/docs/deployment-protection/usage-and-pricing#feature-availability-and-pricing) | A secret URL or an unprotected production alias cannot restrict visitors. |
| Use SQL policy and constraint tests plus independent concurrent requests and real phone checks. | Unit tests alone cannot show that database locks, authorization and installed offline behavior work together. [Supabase database testing](https://supabase.com/docs/guides/database/testing) · [Playwright offline emulation](https://playwright.dev/docs/emulation#offline) | A browser-only test obscures database concurrency and device-install differences. |

Live vendor, dispatch schedule, hosting, clinic configuration values and data handling approvals are explicit release decisions. The demo uses fake providers and records, so those live choices do not block building the private evaluation.

## Implementation checklist

# Tasks: Clinic Booking v2

**Input**: [Phase 00](phase00-setup.md), [Phase 00](phase00-setup.md), [data model](phase01-foundation.md), [contract](phase04-closures.md), [Phase 00](phase00-setup.md), and [Phase 07](phase07-launch.md).

## Format: `[ID] [P?] [Story] Description`

Paths are relative to the repo root. `[P]` marks independent work within a phase after its dependencies are met. FR and SC codes link work to the specification. An approved dependency install, remote database migration, or deployment is a separate operation.

## Phase 1: Setup (Shared Infrastructure)

- [x] T001 Create the approved SvelteKit/Vite scaffold, TypeScript settings, Node pin and npm scripts in `package.json`, `vite.config.ts`, `tsconfig.json` and `.node-version`. Obtain installation approval before dependency setup.
- [x] T002 Configure Svelte check, ESLint, Prettier, Vitest and Playwright in `package.json`, `eslint.config.js`, `.prettierrc`, `vitest.config.ts` and `playwright.config.ts`.

## Phase 2: Foundational (Blocking Prerequisites)

- [x] T003 Define separate local, fake demo and live environment inputs in `.env.example` and `src/lib/server/config.ts`, with fail-closed demo mode and simulated messaging by default. FR-017.
- [x] T004 Write failing access and scheduling constraints tests in `supabase/tests/access.sql` and `supabase/tests/scheduling.sql`. FR-003 through FR-006, SC-001, SC-002.
- [x] T005 Create branch, service and hours schema, relationships, indexes and access rules in `supabase/migrations/0001_clinic_configuration.sql` per `phase01-foundation.md` §Branch (`Branch.id`, `Branch.name`, `Branch.time_zone`, `Branch.active`, `Branch.start_spacing_minutes`, `Branch.cleanup_minutes`) and per `phase01-foundation.md` §Service (`Service.id`, `Service.name_en`, `Service.name_tl`, `Service.duration_minutes`, `Service.active`) and per `phase01-foundation.md` §BranchService (`BranchService.branch_id`, `BranchService.service_id`) and per `phase01-foundation.md` §BranchHours (`BranchHours.id`, `BranchHours.branch_id`, `BranchHours.weekday`, `BranchHours.open_local`, `BranchHours.close_local`). FR-001, FR-003, FR-004.
- [x] T006 Create staff profile, membership and protected read policies in `supabase/migrations/0002_staff_access.sql` per `phase01-foundation.md` §StaffProfile (`StaffProfile.user_id`, `StaffProfile.role`, `StaffProfile.password_change_required`, `StaffProfile.active`) and per `phase01-foundation.md` §StaffBranch (`StaffBranch.user_id`, `StaffBranch.branch_id`). FR-005, FR-006, SC-002.
- [x] T007 Create appointment, closure and impact schema with overlap and uniqueness rules in `supabase/migrations/0003_booking_and_closure.sql` per `phase01-foundation.md` §Appointment (`Appointment.id`, `Appointment.branch_id`, `Appointment.service_id`, `Appointment.status`, `Appointment.starts_at`, `Appointment.ends_at`, `Appointment.patient_name`, `Appointment.patient_phone`, `Appointment.patient_email`, `Appointment.source`) and per `phase01-foundation.md` §Closure (`Closure.id`, `Closure.branch_id`, `Closure.local_date`) and per `phase01-foundation.md` §ClosureImpact (`ClosureImpact.closure_id`, `ClosureImpact.appointment_id`, `ClosureImpact.messenger_recorded_at`, `ClosureImpact.messenger_recorded_by`). FR-002, FR-003, FR-008, FR-009, FR-011.
- [x] T008 Create operation receipts, audit events, notification intents and delivery claim rules in `supabase/migrations/0004_audit_and_delivery.sql` per `phase01-foundation.md` §OperationReceipt (`OperationReceipt.scope`, `OperationReceipt.key`, `OperationReceipt.payload_digest`, `OperationReceipt.result_ref`) and per `phase01-foundation.md` §AuditEvent (`AuditEvent.id`, `AuditEvent.branch_id`, `AuditEvent.actor_user_id`, `AuditEvent.actor_kind`, `AuditEvent.operation`, `AuditEvent.subject_id`, `AuditEvent.occurred_at`) and per `phase01-foundation.md` §Notification (`Notification.id`, `Notification.event_id`, `Notification.impact_closure_id`, `Notification.impact_appointment_id`, `Notification.audience`, `Notification.channel`, `Notification.status`, `Notification.recipient_ref`, `Notification.destination`, `Notification.template_locale`, `Notification.attempt_count`, `Notification.attempt_due_at`, `Notification.lease_expires_at`, `Notification.provider_ref`, `Notification.failure_code`). FR-002, FR-010, FR-012, FR-013, FR-018.
- [x] T009 Implement ordered scheduling locks and transaction routines for timing edits, appointments and closures in `supabase/migrations/0005_clinic_transactions.sql`, calling the locking and status rules in `phase01-foundation.md`. FR-003, FR-004, FR-008, FR-009, FR-018.
- [x] T010 Create session verification, staff scope, password-change and test-mode hooks in `src/hooks.server.ts` and `src/lib/server/auth.ts`. Include fail-closed authorization and private response caching rules. FR-005, FR-006, FR-017, SC-002.
- [x] T011 [P] Create the external CSS base, shared tokens and accessible control primitives in `src/lib/styles/base.css`, `src/lib/styles/tokens.css` and `src/lib/components/Field.svelte` with `src/lib/components/Field.module.css`. FR-014, FR-015.

## Phase 3: User Story 1 - Request a visit (Priority: P1)

**Independent test**: A guest request holds an eligible time. Two guests submitting the same time get exactly one hold and one clear conflict.

- [x] T012 [P] [US1] Write booking contract, timing and race tests in `tests/contract/booking.test.ts`, `tests/unit/availability.test.ts` and `tests/integration/booking-race.test.ts`. Cover changed payload, repeat and closure race. FR-001 through FR-003, SC-001.
- [x] T013 [P] [US1] Write browser coverage for guest progression and both languages in `tests/e2e/public-booking.spec.ts`. FR-002, FR-014, FR-015, SC-005.
- [x] T014 [US1] Implement eligible slot reads, revalidation and guest booking calls in `src/lib/server/scheduling.ts`, `src/lib/server/bookings.ts` and `src/routes/api/availability/+server.ts`. Keep contact information out of availability. FR-001 through FR-003.
- [x] T015 [US1] Implement the translated public clinic and booking journeys in `src/routes/(public)/+page.svelte`, `src/routes/(public)/book/+page.server.ts`, `src/routes/(public)/book/+page.svelte` and `src/lib/features/booking/Booking.module.css`. Keep current form values on conflict and language toggle. FR-001, FR-002, FR-014, FR-015.
- [x] T016 [US1] Implement English and Tagalog dictionaries and public language persistence in `src/lib/features/locale/en.ts`, `src/lib/features/locale/tl.ts`, `src/lib/features/locale/locale.ts` and `src/routes/(public)/+layout.svelte`. FR-014, SC-005.

## Phase 4: User Story 2 - Run the clinic calendar (Priority: P1)

**Independent test**: Owner creates a branch account. Staff cannot access records until changing their password, and a connected authorized calendar reflects a saved change.

- [x] T017 [P] [US2] Write account, branch access, calendar and config scenarios in `tests/contract/staff.test.ts` and `tests/e2e/staff-calendar.spec.ts`. Cover wrong-branch requests, temporary passwords, competing config writes and reconnect. FR-004 through FR-008, SC-002.
- [x] T018 [US2] Build owner-driven user provisioning and temporary-password replacement in `src/lib/server/staff.ts` and the paired `+page.server.ts` and `+page.svelte` files under `src/routes/(staff)/staff/team/`, `src/routes/(staff)/staff/login/` and `src/routes/(staff)/staff/password/`. Keep setup failures gated and use shared form styles. FR-005, FR-006, FR-018.
- [x] T019 [US2] Implement clinic configuration and its authorized forms in `src/lib/server/configuration.ts`, `src/routes/(staff)/staff/settings/+page.server.ts` and `src/routes/(staff)/staff/settings/+page.svelte`. Reject conflicting hours and include safe field errors. FR-004, FR-018.
- [x] T020 [US2] Implement scoped calendar and booking transitions in `src/routes/api/calendar/+server.ts`, `src/routes/(staff)/staff/appointments/+page.server.ts`, `src/routes/(staff)/staff/appointments/+page.svelte` and `src/lib/features/calendar/Calendar.module.css`. Staff-created appointments start confirmed. Expire unreviewed public requests at their start time. FR-006 through FR-008.
- [x] T021 [US2] Implement limited private branch invalidation and reconnect refresh in `src/lib/server/calendar-events.ts`, `src/lib/features/calendar/calendar-realtime.ts` and `supabase/migrations/0006_calendar_realtime.sql`. FR-006, FR-007.

## Phase 5: User Story 3 - Close a branch and contact patients (Priority: P1)

**Independent test**: Close one branch, preview and notify only selected affected visits, then safely retry a simulated failure.

- [x] T022 [P] [US3] Write closure action, message outcome/retry and idempotency scenarios in `tests/contract/closures.test.ts`, `tests/integration/delivery.test.ts` and `tests/e2e/closures.spec.ts`. Include unknown provider outcome, owner alert loop prevention and unselected recipients. FR-009 through FR-013, FR-018, SC-003.
- [x] T023 [US3] Implement closure save, current affected visits and recipient review in `src/lib/server/closures.ts`, `src/routes/(staff)/staff/closures/+page.server.ts`, `src/routes/(staff)/staff/closures/+page.svelte` and `src/lib/features/closures/Closure.module.css`. FR-009 through FR-011.
- [x] T024 [US3] Implement provider-neutral intent dispatch, reconciliation and demo result simulation in `src/lib/server/delivery.ts`, `src/lib/server/simulated-delivery.ts` and `src/routes/api/delivery/receipt/+server.ts`. Never dispatch live messages on Hobby. FR-010, FR-012, FR-013, FR-017, FR-018.
- [x] T025 [US3] Implement selected send attempts, manual Messenger feedback, outcome views and safe retry in `src/routes/(staff)/staff/closures/+page.server.ts` and `src/lib/features/closures/DeliveryResults.svelte` with `src/lib/features/closures/DeliveryResults.module.css`. FR-010 through FR-013.
- [x] T026 [US3] Connect event-to-owner-alert intents for public requests, cancellations, reschedules, closures and failed patient closure sends in `supabase/migrations/0007_owner_alerts.sql` and `src/lib/server/delivery.ts`. FR-012, FR-018.

## Phase 6: User Story 4 - Install and view while offline (Priority: P2)

**Independent test**: Visit online, install and reopen offline on both phone types. Only approved pages and the dated, de-identified schedule are available.

- [x] T027 [P] [US4] Write offline, reconnect, storage and authorization scenarios in `tests/e2e/offline.spec.ts` and `tests/contract/snapshot.test.ts`. FR-015, FR-016, SC-004.
- [x] T028 [US4] Create the install manifest and scoped offline resource allowlist in `static/manifest.webmanifest` and `src/service-worker.ts`. Include localized offline fallback and private response exclusions. FR-015, FR-016.
- [x] T029 [US4] Implement the dated authorized projection and local snapshot lifecycle in `src/routes/api/schedule-snapshot/+server.ts` and `src/lib/features/calendar/offline-schedule.ts`. Clear on logout or known scope change and keep writes online. FR-006, FR-016.
- [x] T030 [US4] Add the read-only offline view and install guidance in `src/lib/features/calendar/OfflineSchedule.svelte` with `src/lib/features/calendar/OfflineSchedule.module.css` and public install help in `src/routes/(public)/+layout.svelte`. FR-015, FR-016.

## Phase 7: User Story 5 - Evaluate v2 privately (Priority: P1)

**Independent test**: Exactly the two authorized testers can complete simulated flows, including via the production test URL.

- [x] T031 [P] [US5] Write test gate and fake-mode assertions in `tests/e2e/private-demo.spec.ts`. Cover signed-out and unauthorized users, protected actions and live provider blocking. FR-017, SC-007.
- [x] T032 [US5] Create fake environment fixtures in `supabase/seed.sql` and `tests/fixtures/clinic.ts`. Include two branches, fake recipients and missing-contact examples. Document the two-account production protection check in [Phase 06](phase06-demo.md). FR-017, SC-007.
- [ ] T033 [US5] Once the private deployment is authorized, set up and verify All Deployments protection and verify both users and all aliases against `docs/implementation/phase07-launch.md`. Keep a copy of the reported Vercel permission with release evidence. FR-017, SC-007.

## Phase 8: Polish & Cross-Cutting Concerns

- [x] T034 Verify the production public bundle and network requests using `tests/e2e/public-bundle.spec.ts` and the built manifest. Confirm that no staff calendar scripts load in public booking. FR-001, SC-006.
- [ ] T035 Run phone, keyboard and screen-reader checks against `docs/implementation/phase07-launch.md`. Record review evidence and clinic approval for both languages and the visual design. FR-014 through FR-016, SC-004, SC-005.
- [ ] T036 After separate approval of providers, spending and dispatch hosting, connect the approved SMS/email adapters and dispatch runner in `src/lib/server/live-delivery.ts` and `src/routes/api/delivery/dispatch/+server.ts`. Verify recipient-safe production-like sends and receipt reconciliation in `tests/integration/live-delivery.test.ts`. FR-010, FR-012, FR-013, FR-019.
- [ ] T037 Prepare and verify the live approval and recovery steps in `docs/implementation/phase07-launch.md`. Confirm provider suitability, quotas, configured clinic values, restorable backup, v1 visit handover, and an approved process to pause public booking during rollback. FR-019.

## Dependencies & Execution Order

### Phase Dependencies

Setup precedes foundational work. Complete the shared schema and session checks before building stories. Write each story's tests before implementation. Account and closure tests need the foundation and fake fixtures, while integrated closure and offline flows need the staff calendar. Run the private environment checks after the feature journeys are usable. Run final production-build and release checks after the demo checks.

### User Story Dependencies

- US1 and the owner controls of US2 can begin after the shared foundation.
- US2 calendar transitions depend on shared booking actions from US1. US3 depends on appointment status and staff scope from US2.
- US4 depends on localized public pages and the scoped calendar. US5 verifies the combined demo with the fake message mode.

### Within Each User Story

Write the story checks first, then implement its actions and UI, and run the independent story test. Keep an explicit handoff for approved live provider work.

### Parallel Opportunities

For US1, booking contract/race work (T012) can run beside public language browser tests (T013). The files are separate and both rely on the documented contract. Shared UI foundation can run alongside schema work.

## Implementation Strategy

### MVP First (User Story 1 Only)

Complete the foundation and the guest request flow locally. Use it as the first integrated checkpoint.

### Incremental Delivery

Add staff access and calendar review, then closure notifications, installation and offline access, and the complete private demo. All approved stories are required for the planned v2 release.

### Parallel Team Strategy

Split by ownership of distinct files after the schema and contracts are agreed. Keep each scheduling invariant in the database writer and avoid simultaneous edits to the same module.

## Notes

Custom checklist markers belong to the requirements reviewer. Tasks remain unchecked until implemented and verified. Do not use v1 records to test the demo.
<!-- docs-sync:start -->
## Generated project references

Refreshed by the local documentation sync. Update the business rule and linked specification requirement when clinic policy changes.

- [Project rulebook](../../.specify/memory/constitution.md) · version 1.0.0 · revision 90c59dbaf988.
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
