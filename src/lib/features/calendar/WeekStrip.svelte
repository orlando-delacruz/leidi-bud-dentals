<script lang="ts">
  import { resolve } from '$app/paths';
  import type { WeekDay } from '#lib/server/calendar-week.ts';
  import { formatDate } from './format.ts';
  import styles from './Calendar.module.css';

  interface Props {
    days: WeekDay[];
    branches: Array<{ id: string; name: string }>;
    selectedBranchId: string;
    selectedDate: string;
  }

  let { days, branches, selectedBranchId, selectedDate }: Props = $props();

  const tone = (branchId: string) =>
    [styles.first, styles.second][branches.findIndex((branch) => branch.id === branchId)] ?? '';
  const nameOf = (branchId: string) =>
    branches.find((branch) => branch.id === branchId)?.name ?? '';
  const href = (day: WeekDay) =>
    `${resolve('/(staff)/staff/appointments')}?branch=${day.branchId ?? selectedBranchId}&date=${day.date}`;
  const visits = (count: number) => `${count} ${count === 1 ? 'visit' : 'visits'}`;
  const summary = (day: WeekDay) =>
    !day.branchId
      ? 'No clinic'
      : day.closed
        ? `${nameOf(day.branchId)} closed`
        : `${nameOf(day.branchId)}, ${visits(day.count)}`;
</script>

<nav aria-label="Days of this week">
  <ol class={styles.week}>
    {#each days as day (day.date)}
      <li>
        <!-- eslint-disable svelte/no-navigation-without-resolve -- resolved in href() -->
        <a
          class={styles.day}
          href={href(day)}
          data-sveltekit-noscroll
          aria-current={day.date === selectedDate ? 'date' : undefined}
          aria-label="{formatDate(day.date, {
            weekday: 'long',
            month: 'long',
            day: 'numeric'
          })}: {summary(day)}"
        >
          <span class={styles.dayName}>
            <span>{formatDate(day.date, { weekday: 'short' })}</span>
            <b>{formatDate(day.date, { day: 'numeric' })}</b>
          </span>
          <span class={styles.dayInfo}>
            {#if day.branchId}
              <i class="{styles.dot} {tone(day.branchId)}"></i>
              {#if day.closed}
                <span class={styles.shut}>Closed</span>
              {:else}
                <span class={styles.dayBranch}>{nameOf(day.branchId)},</span>
                <span>{day.count}</span>
              {/if}
            {:else}
              <span aria-hidden="true">–</span>
            {/if}
          </span>
        </a>
        <!-- eslint-enable svelte/no-navigation-without-resolve -->
      </li>
    {/each}
  </ol>
</nav>
