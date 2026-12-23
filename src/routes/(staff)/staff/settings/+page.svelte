<script lang="ts">
  import { untrack } from 'svelte';
  import { enhance } from '$app/forms';
  import type { PageProps } from './$types';
  import Field from '#lib/components/Field.svelte';
  import styles from '#lib/features/staff/Staff.module.css';

  let { data, form }: PageProps = $props();

  interface HourRow {
    key: string;
    weekday: number;
    openLocal: string;
    closeLocal: string;
  }

  const weekdays = [
    { value: 1, label: 'Monday' },
    { value: 2, label: 'Tuesday' },
    { value: 3, label: 'Wednesday' },
    { value: 4, label: 'Thursday' },
    { value: 5, label: 'Friday' },
    { value: 6, label: 'Saturday' },
    { value: 7, label: 'Sunday' }
  ];

  let hours = $state<HourRow[]>(
    untrack(() =>
      data.hours.map((window) => ({
        key: window.id,
        weekday: window.weekday,
        openLocal: window.openLocal,
        closeLocal: window.closeLocal
      }))
    )
  );

  const hoursJson = $derived(
    JSON.stringify(
      hours.map((window) => ({
        weekday: window.weekday,
        openLocal: window.openLocal,
        closeLocal: window.closeLocal
      }))
    )
  );

  const selectedBranch = $derived(
    data.branches.find((branch) => branch.id === data.selectedBranchId) ?? null
  );
  const fields = $derived(form && 'fields' in form ? (form.fields as Record<string, string>) : {});
  const formAction = $derived(form && 'action' in form ? form.action : null);
  const formError = $derived(form && 'formError' in form ? form.formError : null);
  const savedMessage = $derived(
    formAction === 'branch'
      ? 'Branch details saved.'
      : formAction === 'timing'
        ? 'Hours and timing saved.'
        : formAction === 'service'
          ? 'Service saved.'
          : formAction === 'offering'
            ? 'Branch service saved.'
            : null
  );

  const formErrorText = $derived(
    formError === 'access_denied'
      ? 'Owner access is required.'
      : formError === 'unavailable'
        ? 'Settings are temporarily unavailable. Try again.'
        : null
  );

  const hoursError = $derived(
    fields.hours === 'conflict'
      ? 'These hours conflict with saved visits. Resolve those visits first.'
      : fields.hours === 'overlap'
        ? 'Weekly hours overlap. Adjust the windows.'
        : fields.hours === 'invalid'
          ? 'Enter valid opening and closing times.'
          : null
  );

  function dayHours(weekday: number): HourRow[] {
    return hours.filter((window) => window.weekday === weekday);
  }

  function addWindow(weekday: number): void {
    hours = [
      ...hours,
      {
        key: crypto.randomUUID(),
        weekday,
        openLocal: '09:00',
        closeLocal: '17:00'
      }
    ];
  }

  function removeWindow(key: string): void {
    hours = hours.filter((window) => window.key !== key);
  }

  function offeringFor(serviceId: string) {
    return data.offerings.find(
      (offering) => offering.branchId === data.selectedBranchId && offering.serviceId === serviceId
    );
  }
</script>

<svelte:head>
  <title>Clinic settings · Leidi Bud Dentals</title>
</svelte:head>

<div class={styles.page}>
  <header class={styles.pageHeader}>
    <div>
      <h1>Clinic settings</h1>
      <p>Branch hours, timing, services and online availability.</p>
    </div>
  </header>

  {#if data.unavailable}
    <div class={styles.summary} role="alert">
      Clinic settings are unavailable. Check the server environment.
    </div>
  {:else}
    <form method="GET" class={styles.branchPicker}>
      <div class={styles.field}>
        <label class={styles.label} for="settings-branch">Branch</label>
        <select
          id="settings-branch"
          name="branch"
          data-testid="settings-branch"
          class={styles.select}
          value={data.selectedBranchId ?? ''}
        >
          {#each data.branches as branch (branch.id)}
            <option value={branch.id}>{branch.name}</option>
          {/each}
        </select>
      </div>
      <button type="submit" class={styles.smallButton}>Open branch</button>
    </form>

    {#if savedMessage}
      <div class={styles.success} role="status" data-testid="settings-saved">
        {savedMessage}
      </div>
    {/if}

    {#if formErrorText}
      <div class={styles.summary} role="alert">{formErrorText}</div>
    {/if}

    {#if selectedBranch}
      <div class={styles.settingsGrid}>
        <section class={styles.card}>
          <h2>Branch details</h2>

          <form method="POST" action="?/saveBranch" use:enhance class={styles.form}>
            <input type="hidden" name="branchId" value={selectedBranch.id} />

            <Field
              id="settings-branch-name"
              name="name"
              label="Branch name"
              required
              value={selectedBranch.name}
              error={fields.name === 'required' ? 'Enter a branch name.' : undefined}
              data-testid="settings-branch-name"
            />

            <Field
              id="settings-branch-zone"
              name="timeZone"
              label="Time zone"
              required
              hint="Use an IANA name such as Asia/Manila."
              value={selectedBranch.timeZone}
              error={fields.timeZone ? 'Enter a valid IANA time zone.' : undefined}
              data-testid="settings-branch-timeZone"
            />

            <label class={styles.checkbox}>
              <input type="checkbox" name="active" checked={selectedBranch.active} />
              Branch is active
            </label>

            <button type="submit" class={styles.submit} data-testid="settings-branch-save">
              Save branch details
            </button>
          </form>
        </section>

        <section class={styles.card}>
          <h2>Weekly hours and timing</h2>

          <form
            method="POST"
            action="?/saveTiming"
            use:enhance={() => {
              return async ({ update }) => {
                await update({ reset: false });
              };
            }}
            class={styles.form}
          >
            <input type="hidden" name="branchId" value={selectedBranch.id} />
            <input type="hidden" name="hours" value={hoursJson} />

            <div class={styles.inlineFields}>
              <Field
                id="settings-spacing"
                name="spacing"
                type="number"
                label="Start spacing (minutes)"
                required
                value={String(selectedBranch.startSpacingMinutes)}
                error={fields.spacing ? 'Enter a positive number.' : undefined}
                data-testid="settings-spacing"
              />

              <Field
                id="settings-cleanup"
                name="cleanup"
                type="number"
                label="Cleanup (minutes)"
                required
                value={String(selectedBranch.cleanupMinutes)}
                error={fields.cleanup ? 'Enter zero or more minutes.' : undefined}
                data-testid="settings-cleanup"
              />
            </div>

            <div class={styles.hours}>
              {#each weekdays as day (day.value)}
                <section class={styles.day}>
                  <div class={styles.dayHeader}>
                    <h3>{day.label}</h3>
                    <button
                      type="button"
                      class={styles.smallButton}
                      data-testid={`settings-add-window-${day.value}`}
                      onclick={() => addWindow(day.value)}
                    >
                      Add hours
                    </button>
                  </div>

                  {#each dayHours(day.value) as window (window.key)}
                    <div class={styles.hourRow}>
                      <label class={styles.hourField}>
                        <span>Open</span>
                        <input
                          type="time"
                          class={styles.control}
                          bind:value={window.openLocal}
                          required
                          aria-label={`${day.label} opening time`}
                        />
                      </label>
                      <label class={styles.hourField}>
                        <span>Close</span>
                        <input
                          type="time"
                          class={styles.control}
                          bind:value={window.closeLocal}
                          required
                          aria-label={`${day.label} closing time`}
                        />
                      </label>
                      <button
                        type="button"
                        class={styles.removeButton}
                        onclick={() => removeWindow(window.key)}
                      >
                        Remove
                      </button>
                    </div>
                  {/each}

                  {#if dayHours(day.value).length === 0}
                    <p class={styles.muted}>Closed</p>
                  {/if}
                </section>
              {/each}
            </div>

            {#if hoursError}
              <p class={styles.error} role="alert">{hoursError}</p>
            {/if}

            <button type="submit" class={styles.submit} data-testid="settings-timing-save">
              Save hours and timing
            </button>
          </form>
        </section>
      </div>

      <section class={styles.settingsSection}>
        <div class={styles.pageHeader}>
          <div>
            <h2>Services</h2>
            <p>Names, default lengths and whether the service is available at all.</p>
          </div>
        </div>

        {#if formAction === 'service' && Object.keys(fields).length > 0}
          <div class={styles.summary} role="alert">Check the service fields and try again.</div>
        {/if}

        {#each data.services as service (service.id)}
          <form method="POST" action="?/saveService" use:enhance class={styles.serviceForm}>
            <input type="hidden" name="serviceId" value={service.id} />

            <div class={styles.inlineFields}>
              <Field
                id={`service-en-${service.id}`}
                name="nameEn"
                label="English name"
                required
                value={service.nameEn}
                error={fields.nameEn ? 'Enter an English name.' : undefined}
              />
              <Field
                id={`service-tl-${service.id}`}
                name="nameTl"
                label="Tagalog name"
                required
                value={service.nameTl}
                error={fields.nameTl ? 'Enter a Tagalog name.' : undefined}
              />
              <Field
                id={`service-duration-${service.id}`}
                name="durationMinutes"
                type="number"
                label="Default length (minutes)"
                required
                value={String(service.durationMinutes)}
                error={fields.durationMinutes ? 'Enter a positive length.' : undefined}
              />
            </div>

            <label class={styles.checkbox}>
              <input type="checkbox" name="active" checked={service.active} />
              Service is active
            </label>

            <button type="submit" class={styles.smallButton}>Save service</button>
          </form>
        {/each}

        <form method="POST" action="?/saveService" use:enhance class={styles.serviceForm}>
          <input type="hidden" name="serviceId" value="" />
          <h3>Add a service</h3>

          <div class={styles.inlineFields}>
            <Field
              id="new-service-en"
              name="nameEn"
              label="English name"
              required
              error={fields.nameEn ? 'Enter an English name.' : undefined}
            />
            <Field
              id="new-service-tl"
              name="nameTl"
              label="Tagalog name"
              required
              error={fields.nameTl ? 'Enter a Tagalog name.' : undefined}
            />
            <Field
              id="new-service-duration"
              name="durationMinutes"
              type="number"
              label="Default length (minutes)"
              required
              value="30"
              error={fields.durationMinutes ? 'Enter a positive length.' : undefined}
            />
          </div>

          <label class={styles.checkbox}>
            <input type="checkbox" name="active" checked />
            Service is active
          </label>

          <button type="submit" class={styles.smallButton}>Add service</button>
        </form>
      </section>

      <section class={styles.settingsSection}>
        <div class={styles.pageHeader}>
          <div>
            <h2>Branch services</h2>
            <p>Set this branch’s service length and online booking availability.</p>
          </div>
        </div>

        {#if formAction === 'offering' && Object.keys(fields).length > 0}
          <div class={styles.summary} role="alert">
            Check the branch service fields and try again.
          </div>
        {/if}

        {#each data.services as service (service.id)}
          {@const offering = offeringFor(service.id)}
          <form method="POST" action="?/saveOffering" use:enhance class={styles.offeringForm}>
            <input type="hidden" name="branchId" value={selectedBranch.id} />
            <input type="hidden" name="serviceId" value={service.id} />

            <span class={styles.offeringName}>{service.nameEn}</span>

            <div class={styles.inlineFields}>
              <Field
                id={`offering-duration-${service.id}`}
                name="durationMinutes"
                type="number"
                label="Length at this branch (minutes)"
                required
                value={String(offering?.durationMinutes ?? service.durationMinutes)}
                error={fields.durationMinutes ? 'Enter a positive length.' : undefined}
              />
            </div>

            <label class={styles.checkbox}>
              <input
                type="checkbox"
                name="onlineBookingEnabled"
                checked={offering?.onlineBookingEnabled ?? false}
              />
              Available for online booking
            </label>

            <button type="submit" class={styles.smallButton}>Save branch service</button>
          </form>
        {/each}
      </section>
    {:else}
      <p class={styles.empty}>Create a branch before configuring the clinic.</p>
    {/if}
  {/if}
</div>
