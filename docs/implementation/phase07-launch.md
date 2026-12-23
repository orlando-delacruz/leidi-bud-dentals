# Phase 07: Launch

Prepare the clinic's move from v1 to public v2 booking.

## Work

- After the private demo, approve live hosting, SMS and email providers, and SMS spending.
- Before real patient data is used, approve privacy wording, record retention, privacy-request ownership, and verify backup recovery.
- Approve both branches' actual hours, services, service lengths, start spacing, cleanup time, public contacts, and clinic-reviewed wording.
- Shut down v1 booking. Review promised v1 visits and reserve their agreed times manually in v2 before opening public booking.
- Keep live provider work and public release behind their stated approvals.

## Complete when

The clinic has approved launch inputs, protected promised visits, and recorded the decision to open v2 publicly.


## Validation guide

# Validation quickstart

These commands and scenarios define checks for the future implementation. They require the approved app scaffold and test dependencies and use synthetic fixtures.

## Local setup

1. Follow the approved [technology stack](../techstack.md). Check the pinned Node version and install from the committed lockfile with `npm ci`.
2. Start the isolated database with `npx supabase start` and apply migrations and fake fixtures to that local instance with `npx supabase db reset --local`.
3. Set the test environment variables with demo-safe values, including fake delivery and separate session credentials. Start the app with `npm run dev`.

## Planned checks

| Run or walkthrough | Expected result |
| --- | --- |
| `npm run check`, `npm run lint`, `npm run format:check`, `npm run build` | Types, formatting, lint and production build pass |
| `npm run test:unit` and `npm run test:contract` | Timing, transitions, retries and action responses match the spec |
| `npx supabase test db` and `npm run test:integration` | Access policies pass. Concurrent booking and closure requests never save an invalid hold or double book. |
| `npm run test:e2e` | Guest, owner, temporary-password and wrong-branch flows pass. Closure selection and provider failures stay correct in fake mode. |
| Two authorized calendar sessions | Edit in one session and observe a refresh in the other. Disconnect and reconnect and verify the saved state is restored. |
| Production-build public flow | Verify initial load, navigation and booking send without any staff calendar script. Check the build manifest as well as browser network requests. |
| Android Chrome and iPhone Safari | Install, reopen visited pages and an approved limited schedule offline, reject offline writes, then reconnect and refresh. Inspect browser storage and sign-out behavior. |
| Private deployment | Developer and Yenyen open the production link and finish a booking and simulated closure. A signed-out browser and an uninvited account are denied for pages, actions and aliases. |

## Automated evidence collected

- 2026-12-04: Chromium, mobile Chrome and iPhone Safari journeys passed for public booking, staff access, closures, live refresh, offline fallback and saved schedules.
- 2026-12-04: keyboard tab order reached the skip link, brand, language controls, booking fields, and install disclosure with visible focus rings.
- 2026-12-04: the offline schedule reopened without patient names or contact details, and sign-out cleared local storage.
- Pending human review: VoiceOver/TalkBack/NVDA checks, final English and Tagalog wording approval, visual-design sign-off, and clinic approval.

## Before live release

After the private demo, approve live hosting, providers and SMS spending. Before real patient data is used, approve privacy wording, record retention and privacy-request ownership, then verify backup recovery. Before public booking opens, approve the clinic settings and wording, shut down v1 booking, and reserve outstanding promised v1 visits in v2.

# Clinic readiness checklist: Clinic Booking v2

**Purpose**: Review the clarity and coverage of the booking, messaging, access, and offline requirements.  
**Created**: 2026-12-02  
**Feature**: [Phase 00](phase00-setup.md)

**Review ownership**: The reviewer marks an item `[x]` when its requirements-quality criterion is satisfied. The marker describes the quality of the requirements.

## Booking and closure rules

- [ ] CHK001 Are pending public holds, confirmed staff bookings, expiry, decline, cancellation and rescheduling rules defined for both booking entry points? [Completeness, Spec §FR-002, FR-008]
- [ ] CHK002 Are service length, cleanup, start spacing, branch hours and scheduling conflicts defined consistently? [Consistency, Spec §FR-003, FR-004]
- [ ] CHK003 Are closure timing, future affected visits, and owner-only reopening clear? [Coverage, Spec §FR-003, FR-009]
- [ ] CHK004 Do the requirements define who can configure clinic hours and who owns the final scheduling inputs? [Clarity, Spec §FR-004, Assumptions]

## Staff and communications

- [ ] CHK005 Are owner and staff permissions distinct for appointment and calendar data, closure actions, and account setup? [Clarity, Spec §FR-005 through FR-011]
- [ ] CHK006 Are access requirements explicit for a staff member who still uses their temporary password? [Coverage, Spec §FR-005, SC-002]
- [ ] CHK007 Are recipient eligibility, missing contact details, preview and per-recipient outcomes defined? [Completeness, Spec §FR-010, SC-003]
- [ ] CHK008 Are manual Messenger rules and the events that send an owner SMS clearly differentiated? [Clarity, Spec §FR-011, FR-012]
- [ ] CHK009 Do the requirements distinguish known failure, uncertain send and confirmed success? [Recovery, Spec §FR-013]

## Public and offline experience

- [ ] CHK010 Are reviewed English and Tagalog wording, language switching and preservation of booking input all covered? [Coverage, Spec §FR-014, SC-005]
- [ ] CHK011 Are the phone/browser targets, accessible interaction needs and offline scope defined? [Completeness, Spec §FR-015, FR-016]
- [ ] CHK012 Are restricted offline fields and snapshot deletion conditions stated explicitly? [Privacy, Spec §FR-016, SC-004]
- [ ] CHK013 Are performance acceptance and private demo access objectively measurable? [Measurability, Spec §SC-006, SC-007]

## Dependencies and approval

- [ ] CHK014 Are the fake-data demo rules and live launch prerequisites explicit? [Dependency, Spec §FR-017, FR-019]
- [ ] CHK015 Are the policy for already-promised v1 visits and the boundary around v1 access documented? [Coverage, Spec §FR-019, Assumptions]
- [ ] CHK016 Are the success measures tied to the main journeys and their high-risk exceptions? [Traceability, Spec §SC-001 through SC-007]

## Notes

This checklist is for requirements review before building. Keep reviewer markers under the reviewer's control.

# Specification Quality Checklist: Clinic Booking v2

**Purpose**: Validate specification completeness and quality before planning.  
**Created**: 2026-12-02  
**Feature**: [Phase 00](phase00-setup.md)

## Content Quality

- [x] No implementation details (languages, frameworks, APIs)
- [x] Focused on user value and business needs
- [x] Written for non-technical stakeholders
- [x] All mandatory sections completed

## Requirement Completeness

- [x] No unresolved clarification markers remain
- [ ] Requirements are testable and unambiguous
- [x] Success criteria are measurable
- [x] Success criteria are technology-agnostic
- [x] Acceptance scenarios are defined for all stories
- [x] Edge cases are identified
- [x] Scope is clearly bounded
- [x] Dependencies and assumptions are identified

## Feature Readiness

- [ ] Functional requirements have acceptance coverage
- [x] User scenarios cover primary flows
- [x] The requirements define measurable intended outcomes
- [x] Implementation decisions are recorded in linked design documents

## Notes

The approved clinic rules are recorded in [business-rules](../business-rules/br04-index.md). Clinic configuration values and live service approvals remain release inputs. These checks review the specification. Application behavior needs the later validation runs.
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
