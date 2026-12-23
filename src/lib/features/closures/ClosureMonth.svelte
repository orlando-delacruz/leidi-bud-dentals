<script lang="ts">
  import { resolve } from '$app/paths';
  import { formatDate } from '#lib/features/calendar/format.ts';
  import { monthCells, monthStart } from './month.ts';
  import styles from './Closure.module.css';

  interface Props {
    branchId: string;
    date: string;
    today: string;
    /** ISO weekdays (1 is Monday) on which the branch has hours. */
    openWeekdays: number[];
    closedDates: string[];
    /** Dates with one-day hours. */
    openDates: string[];
  }

  let { branchId, date, today, openWeekdays, closedDates, openDates }: Props = $props();

  const cells = $derived(monthCells(date));
  const href = (day: string) =>
    `${resolve('/(staff)/staff/closures')}?branch=${branchId}&date=${day}`;
  const works = (day: string) =>
    openDates.includes(day) || openWeekdays.includes(new Date(`${day}T00:00:00Z`).getUTCDay() || 7);
  const note = (day: string) =>
    closedDates.includes(day) ? ', closed' : works(day) ? ', open' : ', no clinic';
</script>

<!-- eslint-disable svelte/no-navigation-without-resolve -- every link starts from resolve() above -->
<section class={styles.card} aria-labelledby="closure-month-title">
  <header class={styles.sectionHeader}>
    <h2 id="closure-month-title">{formatDate(date, { month: 'long', year: 'numeric' })}</h2>
    <span class={styles.monthNav}>
      <a
        class={styles.round}
        href={href(monthStart(date, -1))}
        aria-label="Previous month"
        data-sveltekit-noscroll
      >
        ‹
      </a>
      <a
        class={styles.round}
        href={href(monthStart(date, 1))}
        aria-label="Next month"
        data-sveltekit-noscroll
      >
        ›
      </a>
    </span>
  </header>

  <div class={styles.month}>
    {#each ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as weekday (weekday)}
      <span class={styles.weekday} aria-hidden="true">{weekday}</span>
    {/each}

    {#each cells as day, index (day ?? index)}
      {#if day}
        <a
          class="{styles.day} {closedDates.includes(day) ? styles.shut : ''} {day < today
            ? styles.past
            : ''} {day === today ? styles.today : ''}"
          href={href(day)}
          aria-current={day === date ? 'date' : undefined}
          aria-label="{formatDate(day, { month: 'long', day: 'numeric' })}{note(day)}"
          data-sveltekit-noscroll
        >
          <span>{Number(day.slice(8))}</span>
          <i class={works(day) || closedDates.includes(day) ? styles.dot : ''}></i>
        </a>
      {:else}
        <span></span>
      {/if}
    {/each}
  </div>

  <p class={styles.muted}>A dot marks a clinic day. Red is closed.</p>
</section>
