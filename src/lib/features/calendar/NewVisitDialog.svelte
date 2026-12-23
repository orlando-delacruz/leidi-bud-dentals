<script lang="ts">
  import { untrack } from 'svelte';
  import { enhance } from '$app/forms';
  import Field from '#lib/components/Field.svelte';
  import type { CalendarOffering } from '#lib/server/calendar.ts';
  import SlotPicker from './SlotPicker.svelte';
  import styles from './Calendar.module.css';

  interface Props {
    branch: { id: string; name: string; timeZone: string };
    date: string;
    from: string | null;
    offerings: CalendarOffering[];
    /** Field problems and the message from the last save. */
    fields: Record<string, string>;
    message: string | null;
    refresh: unknown;
    onclose: () => void;
  }

  let { branch, date, from, offerings, fields, message, refresh, onclose }: Props = $props();

  let visitDate = $state(untrack(() => date));
  let serviceId = $state(untrack(() => offerings[0]!.serviceId));
  // Errors left from an earlier opening stay hidden.
  let sent = $state(false);

  const problem = (name: string, text: string) => (sent && fields[name] ? text : undefined);

  function modal(dialog: HTMLDialogElement) {
    dialog.showModal();
    return () => dialog.close();
  }
</script>

<dialog class={styles.drawer} aria-labelledby="new-visit-title" {onclose} {@attach modal}>
  <header class={styles.detailHead}>
    <div>
      <h2 id="new-visit-title">New visit</h2>
      <p class={styles.muted}>{branch.name}. The visit is confirmed right away.</p>
    </div>
    <button type="button" class={styles.round} aria-label="Close" onclick={onclose}>×</button>
  </header>

  {#if sent && message}
    <div class={styles.summary} role="alert">{message}</div>
  {/if}

  <form
    method="POST"
    action="?/create"
    class={styles.form}
    use:enhance={() => {
      return async ({ result, update }) => {
        await update();
        sent = true;
        if (result.type === 'redirect') onclose();
      };
    }}
  >
    <input type="hidden" name="branchId" value={branch.id} />

    <label class={styles.field}>
      <span>Service</span>
      <select name="serviceId" class={styles.control} bind:value={serviceId} required>
        {#each offerings as offering (offering.serviceId)}
          <option value={offering.serviceId}>
            {offering.nameEn}, {offering.durationMinutes} min
          </option>
        {/each}
      </select>
    </label>

    <label class={styles.field}>
      <span>Date</span>
      <input type="date" name="date" class={styles.control} bind:value={visitDate} required />
    </label>

    <SlotPicker
      branchId={branch.id}
      {serviceId}
      date={visitDate}
      timeZone={branch.timeZone}
      {from}
      {refresh}
    />

    <Field
      id="calendar-create-name"
      name="name"
      label="Patient name"
      required
      error={problem('name', 'Enter a patient name.')}
    />

    <div class={styles.pair}>
      <Field
        id="calendar-create-phone"
        name="phone"
        type="tel"
        label="Phone number"
        error={problem('phone', 'Enter a valid phone number.')}
      />
      <Field
        id="calendar-create-email"
        name="email"
        type="email"
        label="Email address"
        error={problem('email', 'Enter a valid email address.')}
      />
    </div>

    <p class={problem('contact', 'x') ? styles.error : styles.muted}>
      Add a phone number or an email address.
    </p>

    <div class={styles.pair}>
      <button type="button" class="{styles.button} {styles.quiet}" onclick={onclose}>Close</button>
      <button type="submit" class={styles.button} data-testid="calendar-create-submit">
        Save visit
      </button>
    </div>
  </form>
</dialog>
