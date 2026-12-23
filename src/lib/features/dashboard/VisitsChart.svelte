<script lang="ts">
  import { formatDate } from '#lib/features/calendar/format.ts';
  import styles from './Dashboard.module.css';

  interface Props {
    days: Array<{ date: string; counts: Array<{ branchId: string; count: number }> }>;
    branches: Array<{ id: string; name: string }>;
  }

  let { days, branches }: Props = $props();

  const nameOf = (id: string) => branches.find((branch) => branch.id === id)?.name ?? '';
  const tone = (id: string) =>
    [styles.first, styles.second][branches.findIndex((branch) => branch.id === id)] ?? '';
  // An even top value keeps the middle grid line a whole number.
  const top = $derived(
    Math.max(2, ...days.flatMap((day) => day.counts.map((item) => item.count))) +
      (Math.max(2, ...days.flatMap((day) => day.counts.map((item) => item.count))) % 2)
  );
  const describe = (day: Props['days'][number]) =>
    day.counts.length === 0
      ? 'no visits'
      : day.counts.map((item) => `${item.count} at ${nameOf(item.branchId)}`).join(', ');
  const longDay = (date: string) => formatDate(date, { month: 'short', day: 'numeric' });
</script>

<div class={styles.chart} aria-hidden="true">
  <div class={styles.axis}><span>{top}</span><span>{top / 2}</span><span>0</span></div>
  <div class={styles.plot}>
    {#each days as day (day.date)}
      <div class={styles.column} title="{longDay(day.date)}: {describe(day)}">
        <div class={styles.bars}>
          {#each day.counts as item (item.branchId)}
            <span class={tone(item.branchId)} style:block-size="{(item.count / top) * 100}%"></span>
          {/each}
        </div>
        <span class={styles.tick}>{formatDate(day.date, { day: 'numeric' })}</span>
      </div>
    {/each}
  </div>
</div>

<!-- The same numbers for screen readers. -->
<table class="sr-only">
  <caption>Visits each day</caption>
  <thead><tr><th scope="col">Day</th><th scope="col">Visits</th></tr></thead>
  <tbody>
    {#each days as day (day.date)}
      <tr><th scope="row">{longDay(day.date)}</th><td>{describe(day)}</td></tr>
    {/each}
  </tbody>
</table>
