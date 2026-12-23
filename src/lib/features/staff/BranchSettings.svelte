<script lang="ts">
  import { untrack } from 'svelte';
  import { enhance } from '$app/forms';
  import Field from '#lib/components/Field.svelte';
  import type { ConfigurationBranch, ConfigurationHours } from '#lib/server/configuration.ts';
  import Toggle from './Toggle.svelte';
  import styles from './Staff.module.css';

  interface Props {
    branch: ConfigurationBranch;
    savedHours: ConfigurationHours[];
    fields: Record<string, string>;
  }

  let { branch, savedHours, fields }: Props = $props();

  const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

  // The parent re-creates this for another branch, so the draft starts over.
  let hours = $state(
    untrack(() =>
      savedHours.map((window) => ({
        key: window.id,
        weekday: window.weekday,
        openLocal: window.openLocal,
        closeLocal: window.closeLocal
      }))
    )
  );

  const hoursJson = $derived(
    JSON.stringify(
      hours.map(({ weekday, openLocal, closeLocal }) => ({ weekday, openLocal, closeLocal }))
    )
  );
  const openDays = $derived(new Set(hours.map((window) => window.weekday)).size);
  const hoursError = $derived(
    fields.hours === 'conflict'
      ? 'These hours conflict with saved visits. Resolve those visits first.'
      : fields.hours === 'overlap'
        ? 'Weekly hours overlap. Adjust the windows.'
        : fields.hours === 'invalid'
          ? 'Enter valid opening and closing times.'
          : null
  );

  function addWindow(weekday: number): void {
    hours = [
      ...hours,
      { key: crypto.randomUUID(), weekday, openLocal: '09:00', closeLocal: '17:00' }
    ];
  }

  function setOpen(weekday: number, open: boolean): void {
    if (open) addWindow(weekday);
    else hours = hours.filter((window) => window.weekday !== weekday);
  }
</script>

<div class={styles.split}>
  <section class={styles.card} aria-labelledby="hours-title">
    <header class={styles.cardHead}>
      <div>
        <h2 id="hours-title">Weekly hours</h2>
        <p class={styles.muted}>
          {branch.name} is open {openDays}
          {openDays === 1 ? 'day' : 'days'} a week.
        </p>
      </div>
    </header>

    <!-- Hours and visit timing save together; the timing fields join this form by id. -->
    <form
      id="timing-form"
      method="POST"
      action="?/saveTiming&branch={branch.id}"
      use:enhance={() => {
        return async ({ update }) => {
          await update({ reset: false });
        };
      }}
    >
      <input type="hidden" name="branchId" value={branch.id} />
      <input type="hidden" name="hours" value={hoursJson} />

      {#each weekdays as label, index (label)}
        {@const weekday = index + 1}
        {@const windows = hours.filter((window) => window.weekday === weekday)}
        <div class={styles.day}>
          <Toggle
            label="{label} open"
            checked={windows.length > 0}
            onchange={(event) => setOpen(weekday, event.currentTarget.checked)}
          />
          <h3>{label}</h3>
          <div class={styles.windows}>
            {#each windows as window (window.key)}
              <div class={styles.window}>
                <input
                  type="time"
                  class={styles.control}
                  bind:value={window.openLocal}
                  required
                  aria-label="{label} opening time"
                />
                <span>to</span>
                <input
                  type="time"
                  class={styles.control}
                  bind:value={window.closeLocal}
                  required
                  aria-label="{label} closing time"
                />
                {#if windows.length > 1}
                  <button
                    type="button"
                    class={styles.remove}
                    onclick={() => (hours = hours.filter((item) => item.key !== window.key))}
                  >
                    Remove
                  </button>
                {/if}
              </div>
            {:else}
              <p class={styles.muted}>Closed</p>
            {/each}
          </div>
          {#if windows.length > 0}
            <button
              type="button"
              class={styles.round}
              aria-label="Add more hours on {label}"
              data-testid="settings-add-window-{weekday}"
              onclick={() => addWindow(weekday)}
            >
              +
            </button>
          {/if}
        </div>
      {/each}

      {#if hoursError}
        <p class={styles.error} role="alert">{hoursError}</p>
      {/if}

      <button type="submit" class={styles.submit} data-testid="settings-timing-save">
        Save hours
      </button>
    </form>
  </section>

  <div class={styles.stack}>
    <section class={styles.card} aria-labelledby="details-title">
      <h2 id="details-title">Branch details</h2>

      <form method="POST" action="?/saveBranch&branch={branch.id}" use:enhance class={styles.form}>
        <input type="hidden" name="branchId" value={branch.id} />
        <Field
          id="settings-branch-name"
          name="name"
          label="Branch name"
          required
          value={branch.name}
          error={fields.name === 'required' ? 'Enter a branch name.' : undefined}
          data-testid="settings-branch-name"
        />
        <Field
          id="settings-branch-zone"
          name="timeZone"
          label="Time zone"
          required
          hint="Use an IANA name such as Asia/Manila."
          value={branch.timeZone}
          error={fields.timeZone ? 'Enter a valid IANA time zone.' : undefined}
          data-testid="settings-branch-timeZone"
        />
        <label class={styles.switchRow}>
          <span>Branch is active</span>
          <Toggle label="Branch is active" name="active" checked={branch.active} />
        </label>
        <button type="submit" class={styles.submit} data-testid="settings-branch-save">
          Save details
        </button>
      </form>
    </section>

    <section class={styles.card} aria-labelledby="timing-title">
      <h2 id="timing-title">Visit timing</h2>
      <div class={styles.form}>
        <div class={styles.pair}>
          <Field
            id="settings-spacing"
            name="spacing"
            type="number"
            form="timing-form"
            label="Start every (min)"
            required
            value={String(branch.startSpacingMinutes)}
            error={fields.spacing ? 'Enter a positive number.' : undefined}
            data-testid="settings-spacing"
          />
          <Field
            id="settings-cleanup"
            name="cleanup"
            type="number"
            form="timing-form"
            label="Cleanup (min)"
            required
            value={String(branch.cleanupMinutes)}
            error={fields.cleanup ? 'Enter zero or more minutes.' : undefined}
            data-testid="settings-cleanup"
          />
        </div>
        <button type="submit" form="timing-form" class={styles.submit}>Save timing</button>
      </div>
    </section>
  </div>
</div>
