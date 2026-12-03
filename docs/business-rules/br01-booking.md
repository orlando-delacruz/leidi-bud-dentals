# Booking and schedules

## Patient and staff bookings

- Online patients can request an available future time from today through 60 days ahead, using the selected branch's local time.
- A patient gives a name and at least one valid phone number or email address.
- Online requests start Pending, hold their time, and return a reference. If no staff member has acted when the visit starts, show the request as Expired in calendar history and release its time.
- A staff-created visit starts Confirmed. Confirmation keeps the hold. Declining or cancelling releases it.
- Assigned staff may cancel a future visit for a patient or clinic reason, including within 24 hours of its start.
- A failed reschedule keeps the original time. Only Yenyen may move a visit to another branch.
- V2 covers scheduling and appointment communication. Attendance, treatment, billing, and prices remain with the clinic.

## Branch calendars

- Yenyen configures weekly hours, breaks, start spacing, cleanup time, and service length for each branch.
- A date-specific schedule replaces that date's full weekly schedule, including its breaks. Removing the date-specific schedule restores weekly hours.
- Yenyen chooses which services are available for online booking at each branch.
- A branch can host one visit at a time. The service and cleanup must fit within the branch's open hours.
- Branch hours cannot overlap while Yenyen is the sole dentist. She leaves enough time between branches for travel.
- If a regular schedule or service change conflicts with a saved visit, show the affected visit and require staff to resolve it before saving the change.
- Yenyen approves both branches' actual settings before public booking opens. The old v1 values are references for her review.

<!-- docs-sync:start -->
## Generated project references

Refreshed by the local documentation sync. Update the business rule and linked specification requirement when clinic policy changes.

- [Project rulebook](../../.specify/memory/constitution.md) · version 1.0.0 · revision 90c59dbaf988.
- [Approved feature specification](../implementation/phase00-setup.md) · revision ac75d4c8fc6f.
- Code inputs: none in this area yet.

<!-- docs-sync:end -->
