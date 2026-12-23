<script lang="ts">
  import { onMount } from 'svelte';
  import { resolve } from '$app/paths';
  import {
    clearScheduleSnapshot,
    fetchScheduleSnapshot,
    readScheduleSnapshot,
    type StoredScheduleSnapshot
  } from './offline-schedule.ts';
  import { formatDate, formatTime } from './format.ts';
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

  function savedAtLabel(): string {
    if (!snapshot) return '';
    return new Intl.DateTimeFormat('en-PH', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: snapshot.branch.timeZone
    }).format(new Date(snapshot.storedAt));
  }

  function statusLabel(status: string): string {
    if (status === 'pending') return 'Waiting';
    if (status === 'confirmed') return 'Confirmed';
    return status;
  }
</script>

<section class={styles.panel} data-testid="offline-schedule" aria-labelledby="offline-title">
  <header class={styles.header}>
    <h1 id="offline-title">Saved schedule</h1>
    <p class={styles.muted}>A read-only copy for when the internet is down.</p>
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
    <div class={styles.banner}>
      <div>
        <h2>{online ? 'You are online' : 'You are offline'}</h2>
        <p class={styles.muted} data-testid="offline-saved-at">Saved {savedAtLabel()}</p>
        <p class={styles.muted}>Patient names and contact details are never saved here.</p>
      </div>
      <div class={styles.actions}>
        {#if online}
          <a class={styles.link} href={resolve('/(staff)/staff/appointments')}>Open calendar</a>
        {/if}
        <button type="button" class={styles.clear} data-testid="offline-clear" onclick={clearSaved}>
          Clear copy
        </button>
      </div>
    </div>

    <div class={styles.days} data-testid="offline-date">
      {#each snapshot.days as day (day.date)}
        <section class={styles.day}>
          <header class={styles.dayHead}>
            <div>
              <h3>{formatDate(day.date, { weekday: 'long' })}</h3>
              <p class={styles.muted}>{formatDate(day.date, { month: 'long', day: 'numeric' })}</p>
            </div>
            <span class={styles.branch}>{snapshot.branch.name}</span>
          </header>

          {#if day.appointments.length === 0}
            <p class={styles.muted}>No booked visits.</p>
          {:else}
            <ul class={styles.appointments}>
              {#each day.appointments as appointment (appointment.id)}
                <li class={styles.appointment} data-testid="offline-appointment">
                  <span class={styles.time}>
                    {formatTime(appointment.startsAt, snapshot.branch.timeZone)}
                  </span>
                  <span
                    class="{styles.status} {appointment.status === 'pending'
                      ? styles.waiting
                      : styles.confirmed}"
                  >
                    {statusLabel(appointment.status)}
                  </span>
                </li>
              {/each}
            </ul>
          {/if}
        </section>
      {/each}
    </div>
  {/if}
</section>
