# Phase 01: Foundation

Build the shared data and access rules that later phases depend on.

## Work

- Define branches, branch-specific services and durations, weekly and date-specific hours, staff access, appointments, closures, delivery records, and audit history.
- Enforce branch scope, temporary-password change, one active visit per branch at a time, and non-overlapping branch hours while Yenyen is the sole dentist.
- Use shared database transactions for booking and schedule changes so concurrent actions cannot create conflicting visits.
- Keep patient data out of public responses, technical logs, and persistent offline storage.

## Complete when

Database checks cover access boundaries, schedule conflicts, retries, and concurrent booking attempts.

## Next

Continue to [Phase 02: Booking](phase02-booking.md).


## Data model and integrity rules

# Clinic booking data model

The field definitions below are canonical for this feature. Names use PascalCase for entities and snake_case for fields. Database tables use snake_case. Private contact fields, credentials, and provider identifiers are never sent to the public calendar. Auth passwords stay in Supabase Auth.

## Entities and fields

### Branch

| Field | Definition |
| --- | --- |
| `Branch.id` | UUID primary key |
| `Branch.name` | Required nonblank text |
| `Branch.time_zone` | Required valid IANA time-zone name |
| `Branch.active` | Required boolean |
| `Branch.start_spacing_minutes` | Required positive integer |
| `Branch.cleanup_minutes` | Required nonnegative integer |

### Service

| Field | Definition |
| --- | --- |
| `Service.id` | UUID primary key |
| `Service.name_en` | Required nonblank text |
| `Service.name_tl` | Required nonblank text |
| `Service.duration_minutes` | Required positive integer. The branch-specific service offering supplies the duration used for that branch. |
| `Service.active` | Required boolean |

### BranchService

| Field | Definition |
| --- | --- |
| `BranchService.branch_id` | Required branch foreign key |
| `BranchService.service_id` | Required service foreign key |
| `BranchService.duration_minutes` | Required positive integer for this service at this branch |
| `BranchService.online_booking_enabled` | Required boolean controlling public booking visibility |

### BranchHours

| Field | Definition |
| --- | --- |
| `BranchHours.id` | UUID primary key |
| `BranchHours.branch_id` | Required branch foreign key |
| `BranchHours.weekday` | Required integer from 1 to 7, Monday first |
| `BranchHours.open_local` | Required local time |
| `BranchHours.close_local` | Required local time after open_local within the same local day. Represent an interval across midnight as two weekday intervals |

### StaffProfile

| Field | Definition |
| --- | --- |
| `StaffProfile.user_id` | UUID primary key referencing the authenticated user |
| `StaffProfile.role` | Required owner or staff |
| `StaffProfile.password_change_required` | Required boolean. true for newly provisioned staff |
| `StaffProfile.active` | Required boolean |

### StaffBranch

| Field | Definition |
| --- | --- |
| `StaffBranch.user_id` | Required staff profile foreign key |
| `StaffBranch.branch_id` | Required branch foreign key |

### Appointment

| Field | Definition |
| --- | --- |
| `Appointment.id` | UUID primary key and opaque reference |
| `Appointment.branch_id` | Required branch foreign key |
| `Appointment.service_id` | Required service foreign key |
| `Appointment.status` | Required pending, confirmed, declined, cancelled or expired |
| `Appointment.starts_at` | Required timestamp with time zone |
| `Appointment.ends_at` | Required timestamp with time zone after starts_at, including snapshotted cleanup |
| `Appointment.patient_name` | Required nonblank text |
| `Appointment.patient_phone` | Nullable validated normalized phone number |
| `Appointment.patient_email` | Nullable validated email |
| `Appointment.source` | Required guest or staff |

### Closure

| Field | Definition |
| --- | --- |
| `Closure.id` | UUID primary key |
| `Closure.branch_id` | Required branch foreign key |
| `Closure.local_date` | Required local date |

### ClosureImpact

| Field | Definition |
| --- | --- |
| `ClosureImpact.closure_id` | Required closure foreign key |
| `ClosureImpact.appointment_id` | Required appointment foreign key |
| `ClosureImpact.messenger_recorded_at` | Nullable timestamp with time zone |
| `ClosureImpact.messenger_recorded_by` | Nullable staff profile foreign key. paired with messenger_recorded_at |

### Notification

| Field | Definition |
| --- | --- |
| `Notification.id` | UUID primary key |
| `Notification.event_id` | Required audit event foreign key |
| `Notification.impact_closure_id` | Nullable closure-impact key portion, paired with impact_appointment_id |
| `Notification.impact_appointment_id` | Nullable closure-impact key portion, paired with impact_closure_id |
| `Notification.audience` | Required patient or owner |
| `Notification.channel` | Required sms or email. owner uses sms |
| `Notification.status` | Required queued, sending, accepted, delivered, failed, unknown or skipped |
| `Notification.recipient_ref` | Required opaque recipient reference. unique with event_id and channel |
| `Notification.destination` | Nullable protected phone or email snapshot. present for delivery attempts |
| `Notification.template_locale` | Required en or tl |
| `Notification.attempt_count` | Required nonnegative integer |
| `Notification.attempt_due_at` | Nullable timestamp with time zone for scheduled work |
| `Notification.lease_expires_at` | Nullable timestamp with time zone. required while sending |
| `Notification.provider_ref` | Nullable provider message reference. unique per applicable provider and channel |
| `Notification.failure_code` | Nullable sanitized machine-readable reason |

### AuditEvent

| Field | Definition |
| --- | --- |
| `AuditEvent.id` | UUID primary key |
| `AuditEvent.branch_id` | Nullable branch foreign key. required for branch-specific events |
| `AuditEvent.actor_user_id` | Nullable staff profile foreign key. null for guest, system or provider events |
| `AuditEvent.actor_kind` | Required staff, guest, system or provider |
| `AuditEvent.operation` | Required nonblank operation code |
| `AuditEvent.subject_id` | Required opaque UUID reference |
| `AuditEvent.occurred_at` | Required timestamp with time zone |

### OperationReceipt

| Field | Definition |
| --- | --- |
| `OperationReceipt.scope` | Required nonblank action and actor scope |
| `OperationReceipt.key` | Required client-generated UUID |
| `OperationReceipt.payload_digest` | Required digest of canonical request data for equality comparison |
| `OperationReceipt.result_ref` | Required opaque UUID of the committed outcome |

## Record and transaction rules

- `BranchService` uses the branch and service as a composite key. `StaffBranch` uses the staff and branch as a composite key. At most one closure exists for a branch and local day. `ClosureImpact` uses the closure and appointment as a composite key. Both must belong to the same branch and intersect the affected local day. Each appointment needs at least one contact channel.
- `Appointment.starts_at` to `Appointment.ends_at` is a half-open occupied interval, including cleanup. Pending and confirmed appointments cannot overlap at one branch. A successful reschedule updates the interval. A failed reschedule keeps the existing interval.
- Clinic schedule edits take an exclusive clinic scheduling lock and reject overlapping open windows between active branches during the sole-dentist setup. Appointment and closure writes take a shared clinic scheduling lock, then transaction-scoped locks on every affected branch and local date in stable order. Recheck active services, time fit, closure and state while holding these locks. Use database constraints as the final check against overlapping active holds.
- A guest request is pending and expires at its start time if staff have not acted. Confirmed and pending appointments hold time. Decline, cancellation and expiry release it. A staff-created appointment is confirmed. Repeated requests with the same action scope, key and payload digest return their original reference. A changed payload with the same key is rejected. Save the receipt and audit event in the same transaction as the operation.
- Each notice maps to one audit event and recipient per channel. Closure SMS/email sends also link to an affected visit and deduplicate that visit and channel across repeats. Missing contact creates a visible skipped result. Claim queued work before dispatch and increment attempts once. A proven failure can requeue after checks, whereas an expired sending claim with uncertain provider outcome moves to unknown for reconciliation. Accepted or delivered notices cannot be resent. Only failed patient closure notices can create a failure alert for Yenyen.
- The schedule snapshot is a browser data projection, with branch, dates, times, booking status and last refresh time. It is not a persistent copy of patient or appointment rows. Database backups use an approved retention and recovery procedure before live data.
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
