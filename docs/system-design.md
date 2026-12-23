# System design

```mermaid
flowchart LR
    P[Patient or authorized tester] --> W[SvelteKit on Vercel]
    S[Clinic staff or authorized tester] --> W
    W --> D[Supabase Auth and PostgreSQL]
    D --> R[Branch calendar refresh signal]
    R --> S
    W --> O[Committed message intents]
    O --> M[Demo simulator or approved live provider]
    M --> W
```

## Booking

```mermaid
sequenceDiagram
    participant P as Patient
    participant W as App server
    participant D as Database
    P->>W: Request the selected time
    W->>D: Check and hold time in one transaction
    alt Time is open
        D-->>W: Commit pending booking and alert intent
        W-->>P: Pending reference
    else Time conflicts or branch is closed
        D-->>W: Conflict
        W-->>P: Choose another time
    end
```

## Closure and messages

```mermaid
sequenceDiagram
    participant S as Staff
    participant W as App server
    participant D as Database
    participant M as Message delivery
    S->>W: Save branch closure
    W->>D: Lock branch and day, block booking, record impacts
    D-->>S: Affected visits via app server
    S->>W: Confirm some or all recipients and channel
    W->>D: Store delivery intents
    D->>M: Work picked up after commit
    M-->>W: Outcome per recipient
    W-->>S: Sent, failed or needs review
```

## Operational checks

- If the database is unavailable or paused, the app warns users and does not confirm bookings or closures. The clinic uses its approved contact details for help. Verify the database before a planned demo.
- A message outage leaves saved bookings and closures intact. Keep pending intents, show progress, and use the recovery path in the [backend guide](backend.md).
- Track branch access denials, failed booking requests, delivery backlog, failure rate and provider usage. Use operation identifiers in logs. Keep patient contact details, message text and credentials out of them.
- The private demo and future live environments use separate projects and credentials. Before live use, verify intended provider use, privacy, quota headroom, backup restoration, rollback, and the handover of existing v1 visits.

<!-- docs-sync:start -->
## Generated project references

Refreshed by the local documentation sync. Update the business rule and linked specification requirement when clinic policy changes.

- [Project rulebook](../.specify/memory/constitution.md) · version 1.0.0 · revision 90c59dbaf988.
- [Approved feature specification](implementation/phase00-setup.md) · revision 1ed970a5da1c.
- Code inputs: 279 · revision f85548d625e8.

- [`.env.example`](../.env.example)
- [`AGENTS.md`](../AGENTS.md)
- [`package-lock.json`](../package-lock.json)
- [`package.json`](../package.json)
- [`src/app.d.ts`](../src/app.d.ts)
- [`src/app.html`](../src/app.html)
- [`src/env.ts`](../src/env.ts)
- [`src/hooks.server.ts`](../src/hooks.server.ts)
- [`src/lib/components/Field.module.css`](../src/lib/components/Field.module.css)
- [`src/lib/components/Field.svelte`](../src/lib/components/Field.svelte)
- [`src/lib/components/accordion.ts`](../src/lib/components/accordion.ts)
- [`src/lib/features/booking/Booking.module.css`](../src/lib/features/booking/Booking.module.css)
- 267 more matching files included in the revision.

<!-- docs-sync:end -->
