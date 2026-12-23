# User experience guide

## Public booking

1. Patient picks a branch and service, then a day and available time.
2. The form asks for the contact details needed for the appointment and explains how they will be used.
3. After submission, show a reference and say the request is pending clinic review. If a slot was just taken or the branch closed, keep the usable details and ask the patient to choose another time.
4. Patients contact the clinic to cancel.

The public language toggle is labelled English and Tagalog. It switches between clinic-reviewed translations without losing the current form. Include booking instructions, validation, empty states and confirmations in the review. Label fields directly, connect errors to the field and focus the error summary after an unsuccessful submission.

Most patients use phones. Below 900px wide, booking asks one question per screen (where, what, when, you) and shows a final check before sending. Each step is a history entry, so the phone's back button returns to the previous question. Next and Send stay at the bottom of the screen. Wider screens show all the questions on one page.

## Staff calendar and urgent closure

Show day, branch, appointment status and whether the schedule is current. Put urgent closure near the affected date and make the impacted branch explicit. After saving the closure, show affected appointments and let staff select some or all recipients, review the channel and preview, then send. Show partial successes and the exact recipients who still need follow-up. Allow staff to record a manual Messenger contact.

## Offline and recovery

On first use offline without saved information, show a clear reconnect message. After an online visit, show approved cached public pages and the last saved limited staff schedule. Display its date and last refresh time, make the read-only state clear, and clear staff snapshots on sign-out or known access changes. When the app reconnects, refresh the schedule. Staff actions and patient submissions require a live connection.

Provide keyboard navigation and visible focus. Status and errors use text in addition to color. Review core flows on a narrow phone, with keyboard only and with a screen reader.

<!-- docs-sync:start -->
## Generated project references

Refreshed by the local documentation sync. Update the business rule and linked specification requirement when clinic policy changes.

- [Project rulebook](../.specify/memory/constitution.md) · version 1.0.0 · revision 90c59dbaf988.
- [Approved feature specification](implementation/phase00-setup.md) · revision 1ed970a5da1c.
- Code inputs: 195 · revision 657781e75486.

- [`src/lib/features/booking/Booking.module.css`](../src/lib/features/booking/Booking.module.css)
- [`src/lib/features/booking/BookingSteps.module.css`](../src/lib/features/booking/BookingSteps.module.css)
- [`src/lib/features/booking/BookingSteps.svelte`](../src/lib/features/booking/BookingSteps.svelte)
- [`src/lib/features/booking/BranchChoice.svelte`](../src/lib/features/booking/BranchChoice.svelte)
- [`src/lib/features/booking/Choice.module.css`](../src/lib/features/booking/Choice.module.css)
- [`src/lib/features/booking/Home.module.css`](../src/lib/features/booking/Home.module.css)
- [`src/lib/features/booking/ScheduleChoice.svelte`](../src/lib/features/booking/ScheduleChoice.svelte)
- [`src/lib/features/booking/TreatmentChoice.svelte`](../src/lib/features/booking/TreatmentChoice.svelte)
- [`src/lib/features/booking/VisitSummary.module.css`](../src/lib/features/booking/VisitSummary.module.css)
- [`src/lib/features/booking/VisitSummary.svelte`](../src/lib/features/booking/VisitSummary.svelte)
- [`src/lib/features/booking/booking.copy.ts`](../src/lib/features/booking/booking.copy.ts)
- [`src/lib/features/booking/dates.ts`](../src/lib/features/booking/dates.ts)
- 183 more matching files included in the revision.

### Related approved rule text

- **FR-002** Guests MUST be able to request an available future time from today through 60 days ahead using branch local time. They MUST provide a name and at least one valid phone number or email address. The request starts pending, holds the time, and returns a reference. If still pending when the visit starts, it becomes expired and releases the time. Repeating the same submission MUST return the original result.
- **FR-007** Authorized staff MUST be able to view bookings in the calendar and notice saved changes while connected, with refresh and reconnect recovery.
- **FR-009** Assigned staff MUST be able to close their branch on the current or a future local date. The branch MUST stop accepting new bookings for that date and flag pending and confirmed visits that have not started without cancelling them. Only the owner may reopen a date.
- **FR-010** Staff MUST be able to preview and send patient SMS or email for closures, reopenings, confirmations, declines, cancellations and reschedules, one channel at a time. Missing contacts and delivery results MUST be visible for each selected recipient and channel.
- **FR-014** The public site MUST offer English and Tagalog through a language menu, ask for the language on a first visit and default to English, using clinic-reviewed wording for navigation, clinic information, booking, errors and confirmation. Switching MUST preserve valid booking input.
- **FR-016** Offline use MUST allow approved saved clinic pages and a dated, read-only staff schedule with no patient identity or contact details. Account sign-out and known access changes MUST clear saved staff data. All booking changes, closures and sending MUST require connectivity.

<!-- docs-sync:end -->
