<script lang="ts">
  import { onMount } from 'svelte';
  import { resolve } from '$app/paths';
  import {
    clearScheduleSnapshot,
    fetchScheduleSnapshot,
    readScheduleSnapshot,
    type StoredScheduleSnapshot
  } from './offline-schedule.ts';
  import styles from './OfflineSchedule.module.css';

  type Status = 'loading' | 'ready' | 'empty' | 'denied';

  let status = $state<Status>('loading');
  let snapshot = $state<StoredScheduleSnapshot | null>(null);
  let online = $state(true);

  onMount(() => {
    online = navigator.onLine;

    function handleOnline(): void {
      online = true;
      void load();
    }

    function handleOffline(): void {
      online = false;
    }

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    void load();

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  });

  async function load(): Promise<void> {
    const stored = await readScheduleSnapshot();

    if (!stored) {
      snapshot = null;
      status = 'empty';
      return;
    }

    snapshot = stored;

    if (!navigator.onLine) {
      status = 'ready';
      return;
    }

    const result = await fetchScheduleSnapshot(stored.branch.id, stored.from, stored.to);

    if (result.ok) {
      snapshot = { ...result.snapshot, storedAt: new Date().toISOString() };
      status = 'ready';
      return;
    }

    if (result.reason === 'unauthorized') {
      snapshot = null;
      status = 'denied';
      return;
    }

    status = 'ready';
  }

  async function clearSaved(): Promise<void> {
    await clearScheduleSnapshot();
    snapshot = null;
    status = 'empty';
  }

  function formatTime(instant: string): string {
    return new Intl.DateTimeFormat('en-PH', {
      hour: 'numeric',
      minute: '2-digit',
      timeZone: snapshot?.branch.timeZone ?? 'Asia/Manila'
    }).format(new Date(instant));
  }

  function savedAtLabel(): string {
    if (!snapshot) return '';
    return new Intl.DateTimeFormat('en-PH', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: snapshot.branch.timeZone
    }).format(new Date(snapshot.storedAt));
  }

  function statusLabel(status: string): string {
    if (status === 'pending') return 'Pending';
    if (status === 'confirmed') return 'Confirmed';
    return status;
  }
</script>

<section class={styles.panel} data-testid="offline-schedule" aria-labelledby="offline-title">
  <header class={styles.header}>
    <div>
      <h1 id="offline-title">Saved schedule</h1>
      <p class={styles.muted}>Read-only. Patient names and contact details are never saved here.</p>
    </div>
    <span class={styles.badge}>{online ? 'Online check' : 'Offline'}</span>
  </header>

  {#if status === 'loading'}
    <p class={styles.muted}>Loading the saved schedule…</p>
  {:else if status === 'empty'}
    <div class={styles.empty} data-testid="offline-empty">
      <p>No saved schedule is available on this device.</p>
      <p class={styles.muted}>
        Connect to the internet, open the staff calendar, then return here to save a limited
        schedule.
      </p>
      <a class={styles.link} href={resolve('/(staff)/staff/appointments')}>
        Open the staff calendar
      </a>
    </div>
  {:else if status === 'denied'}
    <div class={styles.empty} data-testid="offline-denied" role="alert">
      <p>Access to the saved schedule has changed.</p>
      <p class={styles.muted}>Sign in again before viewing or saving clinic information.</p>
      <a class={styles.link} href={resolve('/(staff)/staff/login')}>Sign in</a>
    </div>
  {:else if snapshot}
    <div class={styles.summary}>
      <div>
        <h2>{snapshot.branch.name}</h2>
        <p class={styles.muted} data-testid="offline-date">
          {snapshot.from === snapshot.to ? snapshot.from : `${snapshot.from} – ${snapshot.to}`}
        </p>
      </div>
      <p class={styles.saved} data-testid="offline-saved-at">Last refreshed {savedAtLabel()}</p>
    </div>

    <div class={styles.days}>
      {#each snapshot.days as day (day.date)}
        <section class={styles.day}>
          <h3>{day.date}</h3>

          {#if day.appointments.length === 0}
            <p class={styles.muted}>No booked visits.</p>
          {:else}
            <ul class={styles.appointments}>
              {#each day.appointments as appointment (appointment.id)}
                <li class={styles.appointment} data-testid="offline-appointment">
                  <span class={styles.time}>{formatTime(appointment.startsAt)}</span>
                  <span class={styles.status}>{statusLabel(appointment.status)}</span>
                </li>
              {/each}
            </ul>
          {/if}
        </section>
      {/each}
    </div>

    <button type="button" class={styles.clear} data-testid="offline-clear" onclick={clearSaved}>
      Clear saved schedule
    </button>
  {/if}
</section>
