# Launch and v1 handover

## Private evaluation

- Limit the private v2 demo to Yenyen and the developer. Use fake records, a separate data environment, and simulated outbound messages.
- Start the fresh v2 calendar with no patient appointments. Do not copy v1 patient records into the demo.

## Move booking from v1 to v2

- The clinic shuts down v1 booking before opening public v2 booking.
- Before opening v2, review outstanding appointments already promised through v1. Staff manually reserve their agreed times in v2 so public patients cannot take those times.
- V1 may be used as a read-only reference during the handover. Do not migrate its records.

## Approvals before live use

- After the private demo, Yenyen chooses and approves live hosting, SMS and email providers, and the SMS spending limit.
- Before entering real patient data, the clinic approves record retention, public privacy wording, and who handles privacy requests. Verify that a backup can be restored.
- Before public booking opens, Yenyen approves both branches' actual hours, services, service lengths, start spacing, cleanup time, public contact details, and clinic-reviewed wording.

<!-- docs-sync:start -->
## Generated project references

Refreshed by the local documentation sync. Update the business rule and linked specification requirement when clinic policy changes.

- [Project rulebook](../../.specify/memory/constitution.md) · version 1.0.0 · revision 90c59dbaf988.
- [Approved feature specification](../implementation/phase00-setup.md) · revision ac75d4c8fc6f.
- Code inputs: none in this area yet.

<!-- docs-sync:end -->
