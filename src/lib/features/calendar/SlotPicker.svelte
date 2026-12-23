<script lang="ts">
  import { formatTime, localClock } from './format.ts';
  import styles from './Calendar.module.css';

  interface Props {
    branchId: string;
    serviceId: string;
    date: string;
    timeZone: string;
    /** A visit being moved, whose own time counts as free. */
    exclude?: string;
    /** Choose the first time at or after this moment. */
    from?: string | null;
    /** Changes whenever the day's bookings change, so the times reload. */
    refresh?: unknown;
  }

  let { branchId, serviceId, date, timeZone, exclude, from = null, refresh }: Props = $props();

  let slots = $state<string[] | null>(null);
  let failed = $state(false);
  let chosen = $state('');

  $effect(() => {
    void refresh;
    const moving = exclude ? `&exclude=${exclude}` : '';
    const query = `branch=${branchId}&service=${serviceId}&date=${date}${moving}`;
    const wanted = from;
    const request = new AbortController();
    failed = false;

    void (async () => {
      try {
        const response = await fetch(`/api/calendar/slots?${query}`, { signal: request.signal });
        if (!response.ok) throw new Error();
        const body = (await response.json()) as { slots: string[] };
        slots = body.slots;
        if (!body.slots.includes(chosen)) {
          chosen = (wanted ? body.slots.find((slot) => slot >= wanted) : '') ?? '';
        }
      } catch {
        if (request.signal.aborted) return;
        failed = true;
        slots = null;
        chosen = '';
      }
    })();

    return () => request.abort();
  });
</script>

<fieldset class={styles.slots}>
  <legend>Open times</legend>

  {#if failed}
    <p class={styles.error} role="alert">Open times could not be loaded. Try again.</p>
  {:else if slots === null}
    <p class={styles.muted}>Loading open times…</p>
  {:else if slots.length === 0}
    <p class={styles.muted}>No open times on this day. Try another date.</p>
  {:else}
    <div class={styles.chips}>
      {#each slots as slot (slot)}
        <label class={styles.chip}>
          <input
            type="radio"
            name="time"
            value={localClock(slot, timeZone)}
            required
            checked={chosen === slot}
            onchange={() => (chosen = slot)}
          />
          <span>{formatTime(slot, timeZone)}</span>
        </label>
      {/each}
    </div>
  {/if}
</fieldset>
