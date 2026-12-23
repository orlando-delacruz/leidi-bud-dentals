<script lang="ts">
  import { enhance } from '$app/forms';
  import { formatDate } from '#lib/features/calendar/format.ts';
  import type { ConfigurationBranch, OneDayHours } from '#lib/server/configuration.ts';
  import fieldStyles from '#lib/components/Field.module.css';
  import styles from './Staff.module.css';

  interface Props {
    branch: ConfigurationBranch;
    days: OneDayHours[];
    today: string;
    fields: Record<string, string>;
  }

  let { branch, days, today, fields }: Props = $props();

  const blank = () => ({ key: crypto.randomUUID(), openLocal: '09:00', closeLocal: '17:00' });

  let windows = $state([blank()]);

  const windowsJson = $derived(
    JSON.stringify(windows.map(({ openLocal, closeLocal }) => ({ openLocal, closeLocal })))
  );
  const error = $derived(
    fields.oneDay === 'overlap'
      ? 'These hours overlap other open hours on that date.'
      : fields.oneDay === 'past'
        ? 'Choose today or a later date.'
        : fields.oneDay
          ? 'Enter a date and valid opening and closing times.'
          : null
  );
  const action = $derived(`?/saveOneDay&branch=${branch.id}`);
</script>

<section
  class="{styles.card} {styles.oneDay}"
  aria-labelledby="one-day-title"
  data-testid="settings-one-day"
>
  <header class={styles.cardHead}>
    <div>
      <h2 id="one-day-title">One-day hours</h2>
      <p class={styles.muted}>
        Replaces the weekly hours of one date. For a break, add a second window. To close a whole
        date, use Closures.
      </p>
    </div>
  </header>

  {#each days as day (day.date)}
    <form method="POST" {action} use:enhance class={styles.window}>
      <input type="hidden" name="branchId" value={branch.id} />
      <input type="hidden" name="date" value={day.date} />
      <input type="hidden" name="windows" value="[]" />
      <span>
        <strong>
          {formatDate(day.date, { weekday: 'short', month: 'short', day: 'numeric' })}
        </strong>
        {day.windows.map((item) => `${item.openLocal} to ${item.closeLocal}`).join(', ')}
      </span>
      <button type="submit" class={styles.remove}>Restore weekly hours</button>
    </form>
  {/each}

  <form
    method="POST"
    {action}
    class={styles.form}
    use:enhance={() =>
      async ({ update }) =>
        update({ reset: false })}
  >
    <input type="hidden" name="branchId" value={branch.id} />
    <input type="hidden" name="windows" value={windowsJson} />
    <label class={fieldStyles.field}>
      <span>Date</span>
      <input
        type="date"
        name="date"
        min={today}
        class={styles.control}
        required
        data-testid="one-day-date"
      />
    </label>

    {#each windows as window, index (window.key)}
      <div class={styles.window}>
        <input
          type="time"
          class={styles.control}
          bind:value={window.openLocal}
          required
          aria-label="Opening time {index + 1}"
        />
        <span>to</span>
        <input
          type="time"
          class={styles.control}
          bind:value={window.closeLocal}
          required
          aria-label="Closing time {index + 1}"
        />
        {#if windows.length > 1}
          <button
            type="button"
            class={styles.remove}
            onclick={() => (windows = windows.filter((item) => item.key !== window.key))}
          >
            Remove
          </button>
        {/if}
      </div>
    {/each}

    <button type="button" class={styles.small} onclick={() => (windows = [...windows, blank()])}>
      Add another window
    </button>

    {#if error}
      <p class={styles.error} role="alert">{error}</p>
    {/if}

    <button type="submit" class={styles.submit} data-testid="one-day-save">Save this date</button>
  </form>
</section>
