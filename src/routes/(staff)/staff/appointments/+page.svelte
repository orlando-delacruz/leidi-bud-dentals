<script lang="ts">
  import { untrack } from 'svelte';
  import { enhance } from '$app/forms';
  import { resolve } from '$app/paths';
  import { page } from '$app/state';
  import { invalidateAll } from '$app/navigation';
  import type { PageProps } from './$types';
  import {
    startCalendarRealtime,
    type CalendarRealtimeStatus
  } from '#lib/features/calendar/calendar-realtime.ts';
  import {
    fetchScheduleSnapshot,
    saveScheduleSnapshot
  } from '#lib/features/calendar/offline-schedule.ts';
  import styles from '#lib/features/calendar/Calendar.module.css';
  import NewVisitDialog from '#lib/features/calendar/NewVisitDialog.svelte';
  import VisitDetail from '#lib/features/calendar/VisitDetail.svelte';
  import WeekStrip from '#lib/features/calendar/WeekStrip.svelte';
  import { formatDate, formatTime, statusLabels } from '#lib/features/calendar/format.ts';
  import { addDays } from '#lib/features/calendar/dates.ts';

  let { data, form }: PageProps = $props();

  let filterDate = $state(untrack(() => data.date));
  let selectedId = $state('');
  // The Dashboard's "New visit" link opens the panel right away.
  let newVisit = $state<{ from: string | null } | null>(
    untrack(() => (page.url.searchParams.has('new') ? { from: null } : null))
  );
  let lastCalendarDate = untrack(() => data.date);
  let liveStatus = $state<CalendarRealtimeStatus>('connecting');
  let refreshTimer: ReturnType<typeof setTimeout> | null = null;
  let refreshInFlight = false;
  let refreshQueued = false;

  $effect(() => {
    if (data.date === lastCalendarDate) return;
    lastCalendarDate = data.date;
    filterDate = data.date;
  });

  const formAction = $derived(form && 'action' in form ? form.action : null);
  const formError = $derived(form && 'formError' in form ? form.formError : null);
  const fields = $derived(form && 'fields' in form ? (form.fields as Record<string, string>) : {});
  const savedMessage = $derived(
    data.saved === 'create'
      ? 'Confirmed appointment saved.'
      : data.saved === 'confirm'
        ? 'Appointment confirmed.'
        : data.saved === 'decline'
          ? 'Appointment declined.'
          : data.saved === 'cancel'
            ? 'Appointment cancelled.'
            : data.saved === 'reschedule'
              ? 'Appointment rescheduled.'
              : null
  );
  const formErrorText = $derived(
    formError === 'access_denied'
      ? 'You do not have access to this branch.'
      : formError === 'conflict'
        ? 'The appointment changed or that time is no longer available.'
        : formError === 'not_found'
          ? 'That appointment no longer exists.'
          : formError === 'duplicate'
            ? 'This request was already used with different details.'
            : formError === 'sign_in_required'
              ? 'Sign in again to continue.'
              : formError === 'unavailable'
                ? 'The calendar is temporarily unavailable. Try again.'
                : null
  );

  const activeOfferings = $derived(data.offerings.filter((offering) => offering.active));
  const selectedBranchId = $derived(data.selectedBranch?.id ?? null);
  const timeZone = $derived(data.selectedBranch?.timeZone ?? 'Asia/Manila');

  // Without a choice, show the first request that still needs an answer.
  const selected = $derived(
    data.appointments.find((item) => item.id === selectedId) ??
      data.appointments.find((item) => item.status === 'pending') ??
      data.appointments[0] ??
      null
  );

  // Visits and free time together, in the order of the day.
  const rows = $derived(
    [
      ...data.appointments.map((visit) => ({
        at: visit.startsAt,
        key: visit.id,
        visit,
        gap: null
      })),
      ...data.week.openTimes.map((gap) => ({
        at: gap.startsAt,
        key: gap.startsAt,
        visit: null,
        gap
      }))
    ].sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
  );
  const booked = $derived(
    data.appointments.filter((item) => item.status === 'pending' || item.status === 'confirmed')
      .length
  );

  const weekHref = (date: string) =>
    `${resolve('/(staff)/staff/appointments')}?branch=${selectedBranchId}&date=${date}`;

  function select(id: string, button: HTMLElement): void {
    selectedId = id;
    // On a phone the details sit above the list.
    if (matchMedia('(max-width: 47.99rem)').matches) {
      button.closest('section')?.previousElementSibling?.scrollIntoView({ block: 'start' });
    }
  }
  let snapshotKey = untrack(() => '');

  $effect(() => {
    const branch = data.selectedBranch;
    const date = data.date;

    if (!branch || !date) return;
    if (typeof navigator === 'undefined' || !navigator.onLine) return;

    const key = `${branch.id}:${date}`;
    if (key === snapshotKey) return;

    snapshotKey = key;
    void (async () => {
      const result = await fetchScheduleSnapshot(branch.id, date, date, { save: false });
      if (snapshotKey !== key || !result.ok) return;
      await saveScheduleSnapshot(result.snapshot);
    })();
  });

  $effect(() => {
    const branchId = selectedBranchId;
    if (!branchId) return;

    liveStatus = 'connecting';
    const realtime = startCalendarRealtime({
      branchId,
      onSignal: (signal) => {
        if (signal.branchId !== branchId || signal.date !== data.date) return;
        scheduleCalendarRefresh();
      },
      onRefresh: () => scheduleCalendarRefresh(),
      onStatus: (status) => {
        liveStatus = status;
      }
    });

    return () => {
      realtime.stop();
      if (refreshTimer) {
        clearTimeout(refreshTimer);
        refreshTimer = null;
      }
    };
  });

  function scheduleCalendarRefresh(delay = 300): void {
    if (refreshTimer) clearTimeout(refreshTimer);

    refreshTimer = setTimeout(() => {
      refreshTimer = null;
      void refreshCalendar();
    }, delay);
  }

  async function refreshCalendar(): Promise<void> {
    if (refreshInFlight) {
      refreshQueued = true;
      return;
    }

    refreshInFlight = true;

    try {
      await invalidateAll();
    } catch {
      // The manual Refresh control remains available after a failed refresh.
    } finally {
      refreshInFlight = false;

      if (refreshQueued) {
        refreshQueued = false;
        void refreshCalendar();
      }
    }
  }
</script>

<svelte:head>
  <title>Calendar · Leidi Bud Dentals</title>
</svelte:head>

<div class={styles.page}>
  <header class={styles.pageHeader}>
    <div>
      <h1>Calendar</h1>
      <p>See, confirm and move visits.</p>
    </div>

    {#if data.selectedBranch}
      <div class={styles.headerActions}>
        <!-- eslint-disable svelte/no-navigation-without-resolve -- resolved in weekHref() -->
        <div class={styles.weekNav}>
          <a
            class={styles.round}
            href={weekHref(addDays(data.date, -7))}
            aria-label="Previous week"
          >
            ‹
          </a>
          <span class={styles.weekLabel}>
            {formatDate(data.week.days[0]?.date ?? data.date, { month: 'short', day: 'numeric' })}
            to {formatDate(data.week.days[6]?.date ?? data.date, {
              month: 'short',
              day: 'numeric'
            })}
          </span>
          <a class={styles.round} href={weekHref(addDays(data.date, 7))} aria-label="Next week">
            ›
          </a>
        </div>
        <!-- eslint-enable svelte/no-navigation-without-resolve -->
        {#if activeOfferings.length > 0}
          <button
            type="button"
            class={styles.button}
            data-testid="calendar-new"
            onclick={() => (newVisit = { from: null })}
          >
            New visit
          </button>
        {/if}
      </div>
    {/if}
  </header>

  {#if data.unavailable}
    <div class={styles.summary} role="alert">
      The calendar is unavailable. Check the server environment.
    </div>
  {:else if data.selectedBranch}
    <form method="POST" action="?/refresh" use:enhance class={styles.filters}>
      <label class={styles.field}>
        <span>Branch</span>
        <select
          id="calendar-branch"
          name="branch"
          data-testid="calendar-branch"
          class={styles.control}
          value={data.selectedBranch.id}
        >
          {#each data.branches as branch (branch.id)}
            <option value={branch.id}>{branch.name}</option>
          {/each}
        </select>
      </label>

      <label class={styles.field}>
        <span>Date</span>
        <input
          id="calendar-date"
          name="date"
          data-testid="calendar-date"
          type="date"
          class={styles.control}
          bind:value={filterDate}
          required
        />
      </label>

      <button type="submit" class={styles.small} data-testid="calendar-refresh">Refresh</button>
    </form>

    <WeekStrip
      days={data.week.days}
      branches={data.branches}
      selectedBranchId={data.selectedBranch.id}
      selectedDate={data.date}
    />

    {#if savedMessage}
      <div class={styles.success} role="status">{savedMessage}</div>
    {/if}

    {#if formErrorText && !newVisit}
      <div class={styles.summary} role="alert">{formErrorText}</div>
    {/if}

    {#if formAction === 'reschedule' && fields.time}
      <div class={styles.summary} role="alert">Choose an open time.</div>
    {/if}

    <div class={styles.layout}>
      {#if selected}
        {#key selected.id}
          <VisitDetail
            visit={selected}
            branch={data.selectedBranch}
            date={data.date}
            refresh={data.appointments}
          />
        {/key}
      {/if}

      <section
        class={styles.card}
        data-testid="staff-calendar"
        aria-labelledby="calendar-day-title"
      >
        <header class={styles.listHead}>
          <div>
            <h2 id="calendar-day-title">
              {formatDate(data.date, { weekday: 'long', month: 'long', day: 'numeric' })}
            </h2>
            <p class={styles.muted}>
              {data.selectedBranch.name}, {booked}
              {booked === 1 ? 'visit' : 'visits'}{data.week.closed ? ', closed' : ''}
            </p>
          </div>
          <span
            class="{styles.liveStatus} {liveStatus === 'live' ? styles.live : styles.offline}"
            data-testid="calendar-live"
            data-status={liveStatus}
            aria-live="polite"
          >
            <span class={styles.liveDot} aria-hidden="true"></span>
            {liveStatus === 'live'
              ? 'Live updates on'
              : liveStatus === 'connecting'
                ? 'Connecting live updates…'
                : 'Live updates offline. Use Refresh'}
          </span>
        </header>

        {#if rows.length === 0}
          <p class={styles.empty}>No appointments for this day.</p>
        {:else}
          <ul class={styles.rows} role="list">
            {#each rows as row (row.key)}
              <li class={styles.row}>
                <span class={styles.time}>{formatTime(row.at, timeZone)}</span>
                {#if row.visit}
                  <button
                    type="button"
                    class={styles.visit}
                    data-status={row.visit.status}
                    aria-pressed={selected?.id === row.visit.id}
                    onclick={(event) => select(row.visit!.id, event.currentTarget)}
                  >
                    <span>
                      <strong>{row.visit.patientName}</strong>
                      <span class={styles.muted}>{row.visit.serviceNameEn}</span>
                    </span>
                    <span class="{styles.status} {styles[row.visit.status]}">
                      {statusLabels[row.visit.status]}
                    </span>
                  </button>
                {:else if row.gap}
                  <button
                    type="button"
                    class={styles.gap}
                    onclick={() => (newVisit = { from: row.gap!.startsAt })}
                  >
                    <span>Open until {formatTime(row.gap.endsAt, timeZone)}</span>
                    <span class={styles.add}>+ Add visit</span>
                  </button>
                {/if}
              </li>
            {/each}
          </ul>
        {/if}
      </section>
    </div>

    {#if newVisit && activeOfferings.length > 0}
      <NewVisitDialog
        branch={data.selectedBranch}
        date={data.date}
        from={newVisit.from}
        offerings={activeOfferings}
        fields={formAction === 'create' ? fields : {}}
        message={formAction === 'create' ? formErrorText : null}
        refresh={data.appointments}
        onclose={() => (newVisit = null)}
      />
    {/if}
  {:else}
    <p class={styles.empty}>No branch is assigned to this account.</p>
  {/if}
</div>
