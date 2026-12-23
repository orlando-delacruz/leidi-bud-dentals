<script lang="ts">
  import { enhance } from '$app/forms';
  import { resolve } from '$app/paths';
  import { onMount } from 'svelte';
  import { keepOfflineCopy } from '#lib/features/calendar/offline-schedule.ts';
  import type { PageProps } from './$types';
  import { formatDate, formatTime } from '#lib/features/calendar/format.ts';
  import VisitsChart from '#lib/features/dashboard/VisitsChart.svelte';
  import Strands from '#lib/features/staff/Strands.svelte';
  import styles from '#lib/features/dashboard/Dashboard.module.css';

  let { data, form }: PageProps = $props();

  const board = $derived(data.dashboard);
  const calendar = resolve('/(staff)/staff/appointments');

  // Staff land here, so today's copy for offline use is saved from here too.
  onMount(() => {
    const branch = data.dashboard?.todayBranches[0];
    if (branch && navigator.onLine) void keepOfflineCopy(branch.id, data.dashboard!.today);
  });

  const branchOf = (id: string) => board?.branches.find((branch) => branch.id === id);
  const nameOf = (id: string) => branchOf(id)?.name ?? '';
  const zoneOf = (id: string) => branchOf(id)?.timeZone ?? 'Asia/Manila';
  const tone = (id: string) =>
    [styles.first, styles.second][board?.branches.findIndex((branch) => branch.id === id) ?? -1] ??
    '';
  const shortDay = (date: string) =>
    formatDate(date, { weekday: 'short', month: 'short', day: 'numeric' });
  const visits = (count: number) => `${count} ${count === 1 ? 'visit' : 'visits'}`;
  const dayLink = (branchId: string, date: string) => `${calendar}?branch=${branchId}&date=${date}`;

  const savedMessage = $derived(
    data.saved === 'confirm'
      ? 'Appointment confirmed.'
      : data.saved === 'decline'
        ? 'Appointment declined.'
        : null
  );
  const problem = $derived(
    form && 'formError' in form
      ? form.formError === 'conflict' || form.formError === 'not_found'
        ? 'That request changed. Check the calendar and try again.'
        : 'That could not be saved. Try again.'
      : null
  );
  const topCount = $derived(board?.services[0]?.count ?? 0);
</script>

<svelte:head>
  <title>Dashboard · Leidi Bud Dentals</title>
</svelte:head>

<!-- eslint-disable svelte/no-navigation-without-resolve -- every link starts from resolve() above -->
<div class={styles.page} data-testid="staff-dashboard">
  <header class={styles.pageHeader}>
    <div>
      <h1>Dashboard</h1>
      <p class={styles.muted}>Today and what needs an answer.</p>
    </div>
    <a class={styles.new} href="{calendar}?new=1">New visit</a>
  </header>

  {#if savedMessage}
    <div class={styles.success} role="status">{savedMessage}</div>
  {/if}
  {#if problem}
    <div class={styles.problem} role="alert">{problem}</div>
  {/if}

  {#if !board}
    <div class={styles.problem} role="alert">The Dashboard is unavailable. Try again.</div>
  {:else if board.branches.length === 0}
    <p class={styles.muted}>No branch is assigned to this account.</p>
  {:else}
    <section class={styles.hero} aria-labelledby="today-title">
      <Strands class={styles.strands} />

      {#if board.todayBranches.length === 0}
        <h2 id="today-title">No clinic today</h2>
        <p class={styles.heroNote}>{shortDay(board.today)}</p>
      {/if}

      {#each board.todayBranches as branch, index (branch.id)}
        <div class={styles.heroHead}>
          <span class={styles.heroNumber}>{branch.visits}</span>
          <div>
            <h2 id={index === 0 ? 'today-title' : undefined}>
              {branch.visits === 1 ? 'visit' : 'visits'} today at {branch.name}
            </h2>
            <p class={styles.heroNote}>
              {formatDate(board.today, {
                weekday: 'long',
                month: 'long',
                day: 'numeric'
              })}{branch.closed
                ? ', closed'
                : branch.opens && branch.closesAt
                  ? `, ${formatTime(branch.opens, zoneOf(branch.id))} to ${formatTime(branch.closesAt, zoneOf(branch.id))}`
                  : ''}
            </p>
          </div>
        </div>

        {#if branch.items.length > 0}
          <ol class={styles.timeline}>
            {#each branch.items as item (item.visit?.id ?? item.at)}
              <li>
                <span class={styles.slotTime}>{formatTime(item.at, zoneOf(branch.id))}</span>
                <a
                  class="{styles.slot} {item.visit
                    ? item.visit.status === 'pending'
                      ? styles.waiting
                      : styles.booked
                    : styles.free}"
                  href={dayLink(branch.id, board.today)}
                >
                  {#if item.visit}
                    <strong>{item.visit.patient_name}</strong>
                    <span>{item.visit.service}</span>
                    {#if item.visit.status === 'pending'}<span>Waiting</span>{/if}
                  {:else if item.gap}
                    <span>Open until {formatTime(item.gap.endsAt, zoneOf(branch.id))}</span>
                  {/if}
                </a>
              </li>
            {/each}
          </ol>
        {:else}
          <p class={styles.heroNote}>Nothing booked and no time left today.</p>
        {/if}
      {/each}
    </section>

    <dl class="{styles.card} {styles.numbers}">
      <div>
        <dt>Requests waiting</dt>
        <dd>{board.requests.length}</dd>
        <dd>{board.requestsToday} for today</dd>
      </div>
      <div>
        <dt>Booked this week</dt>
        <dd>{board.bookedThisWeek}</dd>
        <dd>Last week had {board.bookedLastWeek}</dd>
      </div>
      <div>
        <dt>Visits on closed dates</dt>
        <dd>{board.closedVisits}</dd>
        <dd>
          {board.nextClosure
            ? `${nameOf(board.nextClosure.branch_id)}, ${shortDay(board.nextClosure.local_date)}`
            : 'No closed dates ahead'}
        </dd>
      </div>
      <div>
        <dt>Open times left today</dt>
        <dd>{board.openTimes.length}</dd>
        <dd>
          {board.openTimes[0]
            ? `Next at ${formatTime(board.openTimes[0].startsAt, zoneOf(board.branches[0]!.id))}`
            : 'No free time left'}
        </dd>
      </div>
    </dl>

    <div class={styles.columns}>
      <div class={styles.stack}>
        <section class={styles.card} aria-labelledby="requests-title">
          <header class={styles.cardHead}>
            <h2 id="requests-title">Requests waiting</h2>
            <a href={calendar}>Open calendar</a>
          </header>

          {#if board.requests.length === 0}
            <p class={styles.muted}>No requests are waiting for an answer.</p>
          {:else}
            <ul class={styles.requests}>
              {#each board.requests.slice(0, 8) as visit (visit.id)}
                <li data-testid="dashboard-request">
                  <a class={styles.who} href={dayLink(visit.branch_id, visit.date)}>
                    <strong>{visit.patient_name}</strong>
                    <span>{visit.service}</span>
                  </a>
                  <span class={styles.when}>
                    <span>
                      {shortDay(visit.date)}, {formatTime(visit.starts_at, zoneOf(visit.branch_id))}
                    </span>
                    <span class={styles.branch}>
                      <i class="{styles.dot} {tone(visit.branch_id)}"></i>{nameOf(visit.branch_id)}
                    </span>
                  </span>
                  <span class={styles.answers}>
                    {#each [['confirm', 'Confirm', '✓'], ['decline', 'Decline', '×']] as [action, label, mark] (action)}
                      <form method="POST" action="?/{action}" use:enhance>
                        <input type="hidden" name="appointmentId" value={visit.id} />
                        <input type="hidden" name="branchId" value={visit.branch_id} />
                        <input type="hidden" name="date" value={visit.date} />
                        <button
                          type="submit"
                          class={action === 'confirm' ? styles.yes : styles.no}
                          aria-label="{label} {visit.patient_name}"
                          title={label}
                        >
                          {mark}
                        </button>
                      </form>
                    {/each}
                  </span>
                </li>
              {/each}
            </ul>
            {#if board.requests.length > 8}
              <p class={styles.muted}>
                And {board.requests.length - 8} more. See them in the calendar.
              </p>
            {/if}
          {/if}
        </section>

        <section class={styles.card} aria-labelledby="chart-title">
          <header class={styles.cardHead}>
            <div>
              <h2 id="chart-title">Visits each day</h2>
              <p class={styles.muted}>The last 14 days</p>
            </div>
            <ul class={styles.legend}>
              {#each board.branches as branch (branch.id)}
                <li><i class="{styles.dot} {tone(branch.id)}"></i>{branch.name}</li>
              {/each}
            </ul>
          </header>
          <VisitsChart days={board.daily} branches={board.branches} />
        </section>
      </div>

      <div class={styles.stack}>
        <section class={styles.card} aria-labelledby="week-title">
          <header class={styles.cardHead}><h2 id="week-title">This week</h2></header>
          <ul class={styles.weekList}>
            {#each board.week as day (day.date)}
              <li>
                <span class={styles.weekDay}>
                  {formatDate(day.date, { weekday: 'short' })}
                  {formatDate(day.date, { day: 'numeric' })}
                </span>
                {#if day.branchId}
                  <span class={styles.branch}>
                    <i class="{styles.dot} {tone(day.branchId)}"></i>{nameOf(day.branchId)}
                  </span>
                  <span class={day.closed ? styles.shut : ''}>
                    {day.closed ? 'Closed' : visits(day.count)}
                  </span>
                {:else}
                  <span class={styles.muted}>No clinic</span>
                {/if}
              </li>
            {/each}
          </ul>
        </section>

        <section class={styles.card} aria-labelledby="services-title">
          <header class={styles.cardHead}>
            <div>
              <h2 id="services-title">Most booked services</h2>
              <p class={styles.muted}>The last 30 days</p>
            </div>
          </header>
          {#if board.services.length === 0}
            <p class={styles.muted}>No visits yet.</p>
          {:else}
            <ul class={styles.services}>
              {#each board.services as service (service.name)}
                <li>
                  <span>{service.name}</span><b>{service.count}</b>
                  <i style:inline-size="{(service.count / topCount) * 100}%"></i>
                </li>
              {/each}
            </ul>
          {/if}
        </section>

        <section class={styles.card} aria-labelledby="sources-title">
          <header class={styles.cardHead}>
            <div>
              <h2 id="sources-title">Who booked</h2>
              <p class={styles.muted}>The last 14 days</p>
            </div>
          </header>
          <ul class={styles.sources}>
            <li>
              <i class="{styles.dot} {styles.online}"></i>Patients online<b>
                {board.sources.online}
              </b>
            </li>
            <li><i class="{styles.dot} {styles.byStaff}"></i>Staff<b>{board.sources.staff}</b></li>
          </ul>
          {#if board.sources.online + board.sources.staff > 0}
            <div class={styles.split} aria-hidden="true">
              <span class={styles.online} style:flex-grow={board.sources.online}></span>
              <span class={styles.byStaff} style:flex-grow={board.sources.staff}></span>
            </div>
          {/if}
        </section>
      </div>
    </div>
  {/if}
</div>
