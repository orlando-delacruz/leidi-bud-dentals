# Visual design guide

## Direction for review

Keep the clinic’s approved identity. Use v1's gold and ivory tones as the starting reference. Public screens should make it easy to see clinic locations and start a booking. The staff panel uses the same visual system with denser text and a clear daily schedule.

| Role | Draft value |
| --- | --- |
| Brand accent | Clinic gold `#886217` for primary actions on appropriate surfaces |
| Strong accent | Deep gold `#654405` for active accents or text |
| Soft accent | Champagne `#D8C6A5` for decoration and nonessential dividers |
| Background and surface | Ivory `#F8F7F3` and white `#FFFFFF` |
| Text | Charcoal `#222222` and muted `#555555` |
| Type | Inter with system sans-serif fallback, subject to asset and brand review |
| Spacing | Draft scale of 4, 8, 12, 16, 24, 32 and 48 CSS pixels |

Use 16 px as the starting body size and readable line heights. Pair text and an icon or label with each status. Verify contrast on the actual foreground and background before approval. Reserve clear color roles for pending, confirmed, closure, warning and error states. Give buttons, fields and dialogs visible focus, busy and error treatments.

Public booking prioritizes the next step and a plain summary. Staff views prioritize branch, date and booking status before secondary controls. The phone calendar defaults to a daily list view with a date selector. Yenyen reviews palette, typography, logos, photographs and major screens before public release.

<!-- docs-sync:start -->
## Generated project references

Refreshed by the local documentation sync. Update the business rule and linked specification requirement when clinic policy changes.

- [Project rulebook](../.specify/memory/constitution.md) · version 1.0.0 · revision 90c59dbaf988.
- [Approved feature specification](implementation/phase00-setup.md) · revision 1ed970a5da1c.
- Code inputs: 72 · revision 7a07d7bd61be.

- [`src/lib/components/Field.module.css`](../src/lib/components/Field.module.css)
- [`src/lib/components/Field.svelte`](../src/lib/components/Field.svelte)
- [`src/lib/components/accordion.ts`](../src/lib/components/accordion.ts)
- [`src/lib/features/booking/Booking.module.css`](../src/lib/features/booking/Booking.module.css)
- [`src/lib/features/booking/BookingSteps.module.css`](../src/lib/features/booking/BookingSteps.module.css)
- [`src/lib/features/booking/Choice.module.css`](../src/lib/features/booking/Choice.module.css)
- [`src/lib/features/booking/Home.module.css`](../src/lib/features/booking/Home.module.css)
- [`src/lib/features/booking/VisitSummary.module.css`](../src/lib/features/booking/VisitSummary.module.css)
- [`src/lib/features/calendar/Calendar.module.css`](../src/lib/features/calendar/Calendar.module.css)
- [`src/lib/features/calendar/OfflineSchedule.module.css`](../src/lib/features/calendar/OfflineSchedule.module.css)
- [`src/lib/features/closures/Closure.module.css`](../src/lib/features/closures/Closure.module.css)
- [`src/lib/features/closures/DeliveryResults.module.css`](../src/lib/features/closures/DeliveryResults.module.css)
- 60 more matching files included in the revision.

### Related approved rule text

- **FR-014** The public site MUST offer English and Tagalog through a language menu, ask for the language on a first visit and default to English, using clinic-reviewed wording for navigation, clinic information, booking, errors and confirmation. Switching MUST preserve valid booking input.
- **FR-015** The app MUST be installable from Safari on iPhone and Chrome on Android and support keyboard access, visible focus, labeled forms and text status feedback.

<!-- docs-sync:end -->
