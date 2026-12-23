<script lang="ts">
  import { enhance } from '$app/forms';
  import Field from '#lib/components/Field.svelte';
  import type { ConfigurationData, ConfigurationService } from '#lib/server/configuration.ts';
  import Toggle from './Toggle.svelte';
  import { priceLabel } from './price.ts';
  import styles from './Staff.module.css';

  interface Props {
    services: ConfigurationData['services'];
    groups: ConfigurationData['groups'];
    offerings: ConfigurationData['offerings'];
    branches: ConfigurationData['branches'];
    fields: Record<string, string>;
    action: string | null;
  }

  let { services, groups, offerings, branches, fields, action }: Props = $props();

  let search = $state('');
  let group = $state('');
  /** A service id, "new", or nothing chosen yet. */
  let editing = $state('');

  const open = $derived(branches.filter((branch) => branch.active));
  const matches = $derived(
    services.filter(
      (service) =>
        (!group || service.groupId === group) &&
        `${service.nameEn} ${service.nameTl}`.toLowerCase().includes(search.trim().toLowerCase())
    )
  );
  const sections = $derived(
    [...groups, { id: null, name: 'Not grouped' }]
      .map((item) => ({ ...item, rows: matches.filter((service) => service.groupId === item.id) }))
      .filter((item) => item.rows.length > 0)
  );
  const current = $derived(services.find((service) => service.id === editing) ?? null);

  const offering = (branchId: string, serviceId: string) =>
    offerings.find((item) => item.branchId === branchId && item.serviceId === serviceId);

  function edit(id: string): void {
    editing = id;
    // Below the list on smaller screens, so bring it into view.
    requestAnimationFrame(() =>
      document.getElementById('service-editor')?.scrollIntoView({ block: 'nearest' })
    );
  }
</script>

<div class={styles.toolbar}>
  <label class={styles.search}>
    <span class="sr-only">Search services</span>
    <input type="search" placeholder="Search services" bind:value={search} />
  </label>
  <button type="button" class={styles.primary} onclick={() => edit('new')}>Add service</button>
</div>

<div class={styles.chips} role="group" aria-label="Group">
  {#each [{ id: '', name: 'All groups' }, ...groups] as item (item.id)}
    <button
      type="button"
      class={styles.chip}
      aria-pressed={group === item.id}
      onclick={() => (group = item.id)}
    >
      {item.name}
    </button>
  {/each}
</div>

{#if (action === 'service' || action === 'offering') && Object.keys(fields).length > 0}
  <div class={styles.summary} role="alert">Check the service fields and try again.</div>
{/if}

<div class={editing ? styles.split : ''}>
  <div class={styles.stack}>
    <p class={styles.muted}>Each switch turns online booking on or off at that branch.</p>

    {#each sections as section (section.id)}
      <section class={styles.card} aria-label={section.name}>
        <h2>{section.name}</h2>
        <ul class={styles.services}>
          {#each section.rows as service (service.id)}
            <li>
              <div class={styles.serviceName}>
                <strong>{service.nameEn}</strong>
                <span class={styles.muted}>{service.nameTl}</span>
                <span class={styles.muted}>
                  {service.durationMinutes} min, {priceLabel(service.priceMin, service.priceMax)}
                  {service.active ? '' : ', inactive'}
                </span>
              </div>
              {#each open as branch (branch.id)}
                {@const row = offering(branch.id, service.id)}
                <form
                  method="POST"
                  action="?/saveOffering&tab=services"
                  class={styles.online}
                  use:enhance={() => {
                    return async ({ update }) => {
                      await update({ reset: false });
                    };
                  }}
                >
                  <input type="hidden" name="branchId" value={branch.id} />
                  <input type="hidden" name="serviceId" value={service.id} />
                  <input
                    type="hidden"
                    name="durationMinutes"
                    value={row?.durationMinutes ?? service.durationMinutes}
                  />
                  <span>{branch.name}</span>
                  <Toggle
                    label="{service.nameEn} online at {branch.name}"
                    name="onlineBookingEnabled"
                    checked={row?.onlineBookingEnabled ?? false}
                    onchange={(event) => event.currentTarget.form?.requestSubmit()}
                  />
                </form>
              {/each}
              <button type="button" class={styles.small} onclick={() => edit(service.id)}>
                Edit<span class="sr-only"> {service.nameEn}</span>
              </button>
            </li>
          {/each}
        </ul>
      </section>
    {:else}
      <p class={styles.muted}>No services match.</p>
    {/each}
  </div>

  {#if editing}
    {#key editing}
      {@render editor(current)}
    {/key}
  {/if}
</div>

{#snippet editor(service: ConfigurationService | null)}
  <section id="service-editor" class="{styles.card} {styles.editor}" aria-label="Edit service">
    <header class={styles.cardHead}>
      <h2>{service ? 'Edit service' : 'Add a service'}</h2>
      <button type="button" class={styles.small} onclick={() => (editing = '')}>Close</button>
    </header>

    <form method="POST" action="?/saveService&tab=services" use:enhance class={styles.form}>
      <input type="hidden" name="serviceId" value={service?.id ?? ''} />
      <Field
        id="service-en"
        name="nameEn"
        label="English name"
        required
        value={service?.nameEn ?? ''}
        error={fields.nameEn ? 'Enter an English name.' : undefined}
      />
      <Field
        id="service-tl"
        name="nameTl"
        label="Tagalog name"
        required
        value={service?.nameTl ?? ''}
        error={fields.nameTl ? 'Enter a Tagalog name.' : undefined}
      />
      <Field
        id="service-duration"
        name="durationMinutes"
        type="number"
        label="Usual length (minutes)"
        required
        value={String(service?.durationMinutes ?? 30)}
        error={fields.durationMinutes ? 'Enter a positive length.' : undefined}
      />
      <label class={styles.switchRow}>
        <span>Service is active</span>
        <Toggle label="Service is active" name="active" checked={service?.active ?? true} />
      </label>
      <button type="submit" class={styles.submit}>
        {service ? 'Save service' : 'Add service'}
      </button>
    </form>

    {#if service}
      {#each open as branch (branch.id)}
        {@const row = offering(branch.id, service.id)}
        <form
          method="POST"
          action="?/saveOffering&tab=services"
          use:enhance
          class="{styles.form} {styles.atBranch}"
        >
          <input type="hidden" name="branchId" value={branch.id} />
          <input type="hidden" name="serviceId" value={service.id} />
          <h3>{branch.name}</h3>
          <Field
            id="offering-{branch.id}"
            name="durationMinutes"
            type="number"
            label="Length at this branch (minutes)"
            required
            value={String(row?.durationMinutes ?? service.durationMinutes)}
            error={fields.durationMinutes ? 'Enter a positive length.' : undefined}
          />
          <label class={styles.switchRow}>
            <span>Available for online booking</span>
            <Toggle
              label="Book online at {branch.name}"
              name="onlineBookingEnabled"
              checked={row?.onlineBookingEnabled ?? false}
            />
          </label>
          <button type="submit" class={styles.small}>Save for {branch.name}</button>
        </form>
      {/each}
    {/if}
  </section>
{/snippet}
