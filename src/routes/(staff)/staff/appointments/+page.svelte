<script lang="ts">
  import { untrack } from 'svelte';
  import { enhance } from '$app/forms';
  import { invalidateAll } from '$app/navigation';
  import type { PageProps } from './$types';
  import Field from '#lib/components/Field.svelte';
  import {
    startCalendarRealtime,
    type CalendarRealtimeStatus
  } from '#lib/features/calendar/calendar-realtime.ts';
  import {
    fetchScheduleSnapshot,
    saveScheduleSnapshot
  } from '#lib/features/calendar/offline-schedule.ts';
  import styles from '#lib/features/calendar/Calendar.module.css';
  import { smoothDetails } from '#lib/components/accordion.ts';

  let { data, form }: PageProps = $props();

  let filterDate = $state(untrack(() => data.date));
  let createDate = $state(untrack(() => data.date));
  let createTime = $state('');
  let rescheduleDates = $state<Record<string, string>>({});
  let rescheduleTimes = $state<Record<string, string>>({});
  let lastCalendarDate = untrack(() => data.date);
  let liveStatus = $state<CalendarRealtimeStatus>('connecting');
  let refreshTimer: ReturnType<typeof setTimeout> | null = null;
  let refreshInFlight = false;
  let refreshQueued = false;

  $effect(() => {
    if (data.date === lastCalendarDate) return;
    lastCalendarDate = data.date;
    filterDate = data.date;
    createDate = data.date;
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

  function formatTime(instant: string): string {
    return new Intl.DateTimeFormat('en-PH', {
      hour: 'numeric',
      minute: '2-digit',
      timeZone: data.selectedBranch?.timeZone ?? 'Asia/Manila'
    }).format(new Date(instant));
  }

  function statusClass(status: string): string {
    if (status === 'pending') return styles.pending;
    if (status === 'confirmed') return styles.confirmed;
    if (status === 'cancelled') return styles.cancelled;
    if (status === 'declined') return styles.declined;
    return styles.expired;
  }

  function contactLine(appointment: (typeof data.appointments)[number]): string {
    return appointment.patientPhone ?? appointment.patientEmail ?? 'No contact details';
  }

  const activeOfferings = $derived(data.offerings.filter((offering) => offering.active));
  const selectedBranchId = $derived(data.selectedBranch?.id ?? null);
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
      <p>Staff bookings, requests and appointment status.</p>
    </div>
  </header>

  {#if data.unavailable}
    <div class={styles.summary} role="alert">
      The calendar is unavailable. Check the server environment.
    </div>
  {:else if data.selectedBranch}
    <form method="POST" action="?/refresh" use:enhance class={styles.filters}>
      <div class={styles.field}>
        <label class={styles.label} for="calendar-branch">Branch</label>
        <select
          id="calendar-branch"
          name="branch"
          data-testid="calendar-branch"
          class={styles.select}
          value={data.selectedBranch.id}
        >
          {#each data.branches as branch (branch.id)}
            <option value={branch.id}>{branch.name}</option>
          {/each}
        </select>
      </div>

      <div class={styles.field}>
        <label class={styles.label} for="calendar-date">Date</label>
        <input
          id="calendar-date"
          data-testid="calendar-date"
          type="date"
          class={styles.control}
          bind:value={filterDate}
          required
        />
        <input type="hidden" name="date" value={filterDate} />
      </div>

      <button type="submit" class={styles.smallButton} data-testid="calendar-refresh">
        Refresh
      </button>
    </form>

    {#if savedMessage}
      <div class={styles.success} role="status">{savedMessage}</div>
    {/if}

    {#if formErrorText}
      <div class={styles.summary} role="alert">{formErrorText}</div>
    {/if}

    <div class={styles.layout}>
      <section
        class={styles.calendarPanel}
        data-testid="staff-calendar"
        aria-labelledby="calendar-day-title"
      >
        <header class={styles.calendarHeader}>
          <h2 id="calendar-day-title">{data.selectedBranch.name}</h2>
          <div class={styles.calendarMeta}>
            <span class={styles.muted}>{data.date}</span>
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
                  : 'Live updates offline — use Refresh'}
            </span>
          </div>
        </header>

        {#if data.appointments.length === 0}
          <p class={styles.empty}>No appointments for this day.</p>
        {:else}
          <ul class={styles.appointments} role="list">
            {#each data.appointments as appointment (appointment.id)}
              <li class={styles.appointment}>
                <span class={styles.time}>{formatTime(appointment.startsAt)}</span>

                <div class={styles.details}>
                  <div class={styles.appointmentHeader}>
                    <strong>{appointment.patientName}</strong>
                    <span class="{styles.status} {statusClass(appointment.status)}">
                      {appointment.status}
                    </span>
                  </div>
                  <p>{appointment.serviceNameEn}</p>
                  <p class={styles.muted}>
                    {appointment.source} · {contactLine(appointment)}
                  </p>
                  {#if appointment.patientNote}
                    <p style="overflow-wrap: anywhere">Message: {appointment.patientNote}</p>
                  {/if}
                </div>

                <div class={styles.actions}>
                  {#if appointment.status === 'pending'}
                    <form method="POST" action="?/confirm" use:enhance>
                      <input type="hidden" name="appointmentId" value={appointment.id} />
                      <input type="hidden" name="branchId" value={data.selectedBranch.id} />
                      <input type="hidden" name="date" value={data.date} />
                      <button type="submit" class={styles.actionButton}>Confirm</button>
                    </form>

                    <form method="POST" action="?/decline" use:enhance>
                      <input type="hidden" name="appointmentId" value={appointment.id} />
                      <input type="hidden" name="branchId" value={data.selectedBranch.id} />
                      <input type="hidden" name="date" value={data.date} />
                      <button type="submit" class={styles.actionButton}>Decline</button>
                    </form>
                  {/if}

                  {#if appointment.status === 'pending' || appointment.status === 'confirmed'}
                    <form method="POST" action="?/cancel" use:enhance>
                      <input type="hidden" name="appointmentId" value={appointment.id} />
                      <input type="hidden" name="branchId" value={data.selectedBranch.id} />
                      <input type="hidden" name="date" value={data.date} />
                      <button type="submit" class="{styles.actionButton} {styles.danger}">
                        Cancel
                      </button>
                    </form>

                    <details class={styles.reschedule} {@attach smoothDetails}>
                      <summary>Reschedule</summary>
                      <form
                        method="POST"
                        action="?/reschedule"
                        use:enhance
                        class={styles.rescheduleForm}
                      >
                        <input type="hidden" name="appointmentId" value={appointment.id} />
                        <input type="hidden" name="branchId" value={data.selectedBranch.id} />
                        <input type="hidden" name="serviceId" value={appointment.serviceId} />

                        <label class={styles.compactField}>
                          <span>New date</span>
                          <input
                            type="date"
                            class={styles.control}
                            bind:value={rescheduleDates[appointment.id]}
                            required
                          />
                          <input
                            type="hidden"
                            name="date"
                            value={rescheduleDates[appointment.id] ?? ''}
                          />
                        </label>
                        <label class={styles.compactField}>
                          <span>New time</span>
                          <input
                            type="time"
                            class={styles.control}
                            bind:value={rescheduleTimes[appointment.id]}
                            required
                          />
                          <input
                            type="hidden"
                            name="time"
                            value={rescheduleTimes[appointment.id] ?? ''}
                          />
                        </label>

                        <button type="submit" class={styles.actionButton}>Move appointment</button>
                        {#if formAction === 'reschedule' && fields.time}
                          <span class={styles.error}>Enter a valid time.</span>
                        {/if}
                      </form>
                    </details>
                  {/if}
                </div>
              </li>
            {/each}
          </ul>
        {/if}
      </section>

      <aside class={styles.createPanel}>
        <h2>New appointment</h2>
        <p class={styles.muted}>Staff-created appointments start confirmed.</p>

        {#if activeOfferings.length === 0}
          <p class={styles.empty}>No services are configured for this branch.</p>
        {:else}
          <form method="POST" action="?/create" use:enhance class={styles.form}>
            <input type="hidden" name="branchId" value={data.selectedBranch.id} />

            <div class={styles.field}>
              <label class={styles.label} for="calendar-create-service">Service</label>
              <select id="calendar-create-service" name="serviceId" class={styles.select} required>
                {#each activeOfferings as offering (offering.serviceId)}
                  <option value={offering.serviceId}>
                    {offering.nameEn} · {offering.durationMinutes} min
                  </option>
                {/each}
              </select>
            </div>

            <div class={styles.inlineFields}>
              <div class={styles.field}>
                <label class={styles.label} for="calendar-create-date">Date</label>
                <input
                  id="calendar-create-date"
                  type="date"
                  class={styles.control}
                  bind:value={createDate}
                  required
                />
                <input type="hidden" name="date" value={createDate} />
              </div>

              <div class={styles.field}>
                <label class={styles.label} for="calendar-create-time">Time</label>
                <input
                  id="calendar-create-time"
                  type="time"
                  class={styles.control}
                  bind:value={createTime}
                  required
                  aria-invalid={formAction === 'create' && fields.time ? 'true' : undefined}
                />
                <input type="hidden" name="time" value={createTime} />
              </div>
            </div>

            {#if formAction === 'create' && fields.time}
              <p class={styles.error}>Enter a valid time.</p>
            {/if}

            <Field
              id="calendar-create-name"
              name="name"
              label="Patient name"
              required
              error={formAction === 'create' && fields.name ? 'Enter a patient name.' : undefined}
            />

            <div class={styles.inlineFields}>
              <Field
                id="calendar-create-phone"
                name="phone"
                type="tel"
                label="Phone number"
                error={formAction === 'create' && fields.phone
                  ? 'Enter a valid phone number.'
                  : undefined}
              />
              <Field
                id="calendar-create-email"
                name="email"
                type="email"
                label="Email address"
                error={formAction === 'create' && fields.email
                  ? 'Enter a valid email address.'
                  : undefined}
              />
            </div>

            {#if formAction === 'create' && fields.contact}
              <p class={styles.error}>Add a phone number or email address.</p>
            {/if}

            <button type="submit" class={styles.submit}> Create confirmed appointment </button>
          </form>
        {/if}
      </aside>
    </div>
  {:else}
    <p class={styles.empty}>No branch is assigned to this account.</p>
  {/if}
</div>
