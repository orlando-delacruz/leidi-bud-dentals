<script lang="ts">
  import { resolve } from '$app/paths';
  import { page } from '$app/state';
  import type { PageProps } from './$types';
  import BranchSettings from '#lib/features/staff/BranchSettings.svelte';
  import OneDayHours from '#lib/features/staff/OneDayHours.svelte';
  import ServiceSettings from '#lib/features/staff/ServiceSettings.svelte';
  import type { ConflictingVisit } from '#lib/server/configuration.ts';
  import { formatDate, formatTime } from '#lib/features/calendar/format.ts';
  import styles from '#lib/features/staff/Staff.module.css';

  let { data, form }: PageProps = $props();

  const tab = $derived(page.url.searchParams.get('tab') === 'services' ? 'services' : 'branches');
  const settings = resolve('/(staff)/staff/settings');

  const selectedBranch = $derived(
    data.branches.find((branch) => branch.id === data.selectedBranchId) ?? null
  );
  const fields = $derived(form && 'fields' in form ? (form.fields as Record<string, string>) : {});
  const formAction = $derived(form && 'action' in form ? (form.action as string) : null);
  const formError = $derived(form && 'formError' in form ? form.formError : null);
  const failed = $derived(Object.keys(fields).length > 0 || Boolean(formError));
  const savedMessage = $derived(
    failed
      ? null
      : formAction === 'branch'
        ? 'Branch details saved.'
        : formAction === 'timing'
          ? 'Hours and timing saved.'
          : formAction === 'oneDay'
            ? 'One-day hours saved.'
            : formAction === 'service'
              ? 'Service saved.'
              : formAction === 'offering'
                ? 'Branch service saved.'
                : null
  );
  const conflicts = $derived(
    form && 'conflicts' in form ? (form.conflicts as ConflictingVisit[]) : []
  );
  const calendar = resolve('/(staff)/staff/appointments');
  const formErrorText = $derived(
    formError === 'access_denied'
      ? 'Owner access is required.'
      : formError === 'unavailable'
        ? 'Settings are temporarily unavailable. Try again.'
        : null
  );
</script>

<svelte:head>
  <title>Clinic settings · Leidi Bud Dentals</title>
</svelte:head>

<!-- eslint-disable svelte/no-navigation-without-resolve -- every link starts from resolve() above -->
<div class={styles.page}>
  <header class={styles.pageHeader}>
    <div>
      <h1>Settings</h1>
      <p>Branches, hours and services.</p>
    </div>
    <nav class={styles.tabs} aria-label="Settings sections">
      <a
        href="{settings}?branch={data.selectedBranchId ?? ''}"
        aria-current={tab === 'branches' ? 'page' : undefined}
        data-sveltekit-noscroll
      >
        Branches
      </a>
      <a
        href="{settings}?tab=services&branch={data.selectedBranchId ?? ''}"
        aria-current={tab === 'services' ? 'page' : undefined}
        data-sveltekit-noscroll
      >
        Services
      </a>
    </nav>
  </header>

  {#if data.unavailable}
    <div class={styles.summary} role="alert">
      Clinic settings are unavailable. Check the server environment.
    </div>
  {:else}
    {#if savedMessage}
      <div class={styles.success} role="status" data-testid="settings-saved">{savedMessage}</div>
    {/if}
    {#if formErrorText}
      <div class={styles.summary} role="alert">{formErrorText}</div>
    {/if}
    {#if formError === 'visits'}
      <div class={styles.summary} role="alert" data-testid="settings-conflicts">
        <p>Not saved. Move or cancel these visits first, then save again.</p>
        <ul>
          {#each conflicts as visit (visit.id)}
            <li>
              <a href="{calendar}?branch={visit.branchId}&date={visit.date}">
                {formatDate(visit.date, { weekday: 'short', month: 'short', day: 'numeric' })},
                {formatTime(visit.startsAt, visit.timeZone)}
              </a>
              {visit.patientName}, {visit.serviceName}, {visit.branchName}
            </li>
          {/each}
        </ul>
      </div>
    {/if}

    {#if tab === 'services'}
      <ServiceSettings
        services={data.services}
        groups={data.groups}
        offerings={data.offerings}
        branches={data.branches}
        {fields}
        action={formAction}
      />
    {:else if selectedBranch}
      <nav class={styles.branches} aria-label="Branch">
        {#each data.branches as branch (branch.id)}
          <a
            class={styles.branch}
            href="{settings}?branch={branch.id}"
            aria-current={branch.id === selectedBranch.id ? 'true' : undefined}
            data-sveltekit-noscroll
          >
            <strong>{branch.name}</strong>
            <span class={styles.muted}>{branch.active ? 'Active' : 'Inactive'}</span>
          </a>
        {/each}
      </nav>

      {#key selectedBranch.id}
        <BranchSettings branch={selectedBranch} savedHours={data.hours} {fields} />
        <OneDayHours branch={selectedBranch} days={data.oneDayHours} today={data.today} {fields} />
      {/key}
    {:else}
      <p class={styles.muted}>Create a branch before configuring the clinic.</p>
    {/if}
  {/if}
</div>
