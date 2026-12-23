# Frontend guide

## Reuse and file ownership

Put shared primitives such as buttons, input fields, error summaries, dialogs and status messages in `src/lib/components/`. Prefer composition with slots or snippets. Promote a component when multiple features share the same behavior and accessibility needs. Keep booking-specific fields and staff calendar views near their feature.

Each component keeps its markup in `.svelte`. Put business logic in TypeScript modules, and import external `.module.css` files for component-specific styles. Shared style values and global CSS belong in `src/lib/styles/`. Use component inputs that describe what the UI needs, and keep network requests and role decisions at the route or private server layer.

## Loading and responsiveness

- Keep staff-only imports inside staff routes or staff features. Split the calendar by route and load optional heavy calendar views on demand. Validate the production browser requests and import graph for public booking.
- Load branch and service information independently of live slot availability. Refresh slots when the patient changes branch, service or day. Preserve valid inputs after a conflict and request fresh times.
- Scope live subscriptions to active branch and date data. Close obsolete subscriptions on navigation and refetch when the connection returns.
- Use stable image dimensions, responsive images, and a limited set of local font files. Avoid loading nonessential images before the primary booking action.
- Keep messages and labels in reviewed English and Tagalog dictionaries. The language toggle changes document language, validation copy and booking confirmation copy while preserving the active form.
- Provide loading, empty, error and offline states. Use native HTML controls where possible, keyboard-operable dialogs, and visible focus. Follow the [UI guide](ui.md) and [journeys](ux.md).

<!-- docs-sync:start -->
## Generated project references

Refreshed by the local documentation sync. Update the business rule and linked specification requirement when clinic policy changes.

- [Project rulebook](../.specify/memory/constitution.md) · version 1.0.0 · revision 90c59dbaf988.
- [Approved feature specification](implementation/phase00-setup.md) · revision 1ed970a5da1c.
- Code inputs: 203 · revision df84093af085.

- [`src/lib/components/Field.module.css`](../src/lib/components/Field.module.css)
- [`src/lib/components/Field.svelte`](../src/lib/components/Field.svelte)
- [`src/lib/components/accordion.ts`](../src/lib/components/accordion.ts)
- [`src/lib/features/booking/Booking.module.css`](../src/lib/features/booking/Booking.module.css)
- [`src/lib/features/booking/BookingSteps.module.css`](../src/lib/features/booking/BookingSteps.module.css)
- [`src/lib/features/booking/BookingSteps.svelte`](../src/lib/features/booking/BookingSteps.svelte)
- [`src/lib/features/booking/BranchChoice.svelte`](../src/lib/features/booking/BranchChoice.svelte)
- [`src/lib/features/booking/Choice.module.css`](../src/lib/features/booking/Choice.module.css)
- [`src/lib/features/booking/Home.module.css`](../src/lib/features/booking/Home.module.css)
- [`src/lib/features/booking/ScheduleChoice.svelte`](../src/lib/features/booking/ScheduleChoice.svelte)
- [`src/lib/features/booking/TreatmentChoice.svelte`](../src/lib/features/booking/TreatmentChoice.svelte)
- [`src/lib/features/booking/VisitSummary.module.css`](../src/lib/features/booking/VisitSummary.module.css)
- 191 more matching files included in the revision.

### Related approved rule text

- **FR-001** The public site MUST show configured branches, bookable services and currently available times. Public availability MUST exclude patient details.
- **FR-014** The public site MUST offer English and Tagalog through a language menu, ask for the language on a first visit and default to English, using clinic-reviewed wording for navigation, clinic information, booking, errors and confirmation. Switching MUST preserve valid booking input.
- **FR-015** The app MUST be installable from Safari on iPhone and Chrome on Android and support keyboard access, visible focus, labeled forms and text status feedback.
- **FR-016** Offline use MUST allow approved saved clinic pages and a dated, read-only staff schedule with no patient identity or contact details. Account sign-out and known access changes MUST clear saved staff data. All booking changes, closures and sending MUST require connectivity.
- **SC-006** In a production demo build, opening and submitting the public booking flow loads zero staff calendar scripts. Test the initial entry, route navigation and completion.

<!-- docs-sync:end -->
