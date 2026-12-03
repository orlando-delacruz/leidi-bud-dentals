<!--
Sync Impact Report (remove after review, before committing)
Version: unratified template to 1.0.0
Principles: initial adoption of scope, architecture, data, UX, and evidence rules.
Sections added: Change and Release Approvals; Development Workflow.
Sections removed: none. Follow-up: none for this ratification.
-->
# Leidi Bud Dentals v2 Constitution

## Core Principles

### I. Document Approved Intent First

Work MUST start from the approved scope and current project documentation. Clinic rules
MUST be confirmed when missing or contradictory. Feature requirements, design, tasks and
analysis MUST precede application implementation. The v1 project MUST be treated as a
read-only reference in this project.

### II. Keep One Maintainable Application

Public and staff journeys MUST live in one feature-organized SvelteKit app. Share proven UI
patterns and booking rules at their owning module. Keep CSS in separate files, business
logic in TypeScript, and private logic in server-only modules. Changes MUST be targeted.
Public booking MUST load without staff calendar code.

### III. Protect Clinic Data and Booking Integrity

The server MUST validate writes and enforce role and branch access. Database rules MUST
prevent overlapping active bookings and keep booking and closure changes consistent under
concurrency. Retries MUST avoid duplicate effects. Demo and live environments MUST use
separate data. Real patient records MUST stay out of demos. Private patient data,
credentials and secrets MUST stay out of public responses, logs and persistent offline
storage.

### IV. Make the Main Journeys Usable

Public booking MUST support clinic-reviewed English and Tagalog copy. Core journeys MUST
work on mobile and with keyboard navigation, visible focus, and readable feedback. Offline
access MUST be limited to approved saved content and a dated, de-identified staff schedule.
Booking changes, closures and sending MUST require a connection.

### V. Verify Before Claiming Completion

Validation MUST cover booking races, branch access, account setup, closures, both public
languages, offline behavior, and delivery failures. Documents MUST name measurable
acceptance checks. Reports MUST state which checks actually ran and their results.

## Change and Release Approvals

Obtain approval before critical architecture, clinic policy, financial, security, database
or production changes, dependency installations, and changes to project defaults. Use the
Hobby deployment only for the approved private evaluation with fake records. Production
hosting, real patient data and paid messaging require their own release approvals.

## Development Workflow

Analyze, plan, implement, test, review, fix and report. Keep each rule in its owning
document and link to it from dependent documents. During review, check each requirement
against the tasks and test plan. Record known release gates and stop where the authorized
scope ends.

## Governance

This constitution governs project planning and reviews. An amendment MUST record the
reason, obtain project owner approval, and reconcile affected guides and feature artifacts.
Use a major version for incompatible governance changes, a minor version for added or
expanded principles, and a patch for wording clarifications. Planning and release reviews
MUST document alignment with the current version.

**Version**: 1.0.0 | **Ratified**: 2026-12-02 | **Last Amended**: 2026-12-02
