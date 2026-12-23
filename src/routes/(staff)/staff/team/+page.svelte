<script lang="ts">
  import { untrack } from 'svelte';
  import { enhance } from '$app/forms';
  import type { PageProps } from './$types';
  import Field from '#lib/components/Field.svelte';
  import styles from '#lib/features/staff/Staff.module.css';

  let { data, form }: PageProps = $props();

  type Issues = Record<string, string>;

  const initial = untrack(() => ({
    email: form && 'values' in form ? (form.values?.email ?? '') : '',
    branches: form && 'values' in form ? (form.values?.branchIds ?? []) : []
  }));

  let email = $state(initial.email);
  let selectedBranches = $state<string[]>(initial.branches);

  const issues: Issues = $derived(
    form && 'fields' in form && form.fields ? (form.fields as Issues) : {}
  );
  const success = $derived(Boolean(form && 'success' in form && form.success));
  const createdEmail = $derived(form && 'createdEmail' in form ? form.createdEmail : null);
  const errorMessage = $derived(
    form && 'formError' in form
      ? form.formError === 'access_denied'
        ? 'Owner access is required.'
        : form.formError === 'setup_failed'
          ? 'The account could not be completed. Nothing was enabled; try again.'
          : 'Account setup is temporarily unavailable. Try again.'
      : null
  );

  $effect(() => {
    if (!form || !('values' in form) || !form.values) return;

    email = form.values.email;
    selectedBranches = form.values.branchIds;
  });
</script>

<svelte:head>
  <title>Team · Leidi Bud Dentals</title>
</svelte:head>

<div class={styles.page}>
  <header class={styles.pageHeader}>
    <div>
      <h1>Team</h1>
      <p>Create staff accounts and assign them to branches.</p>
    </div>
  </header>

  {#if data.unavailable}
    <div class={styles.summary} role="alert">
      Account setup is unavailable. Check the server environment.
    </div>
  {/if}

  <div class={styles.teamGrid}>
    <section class={styles.card}>
      <h2>New staff account</h2>
      <p class={styles.intro}>
        The staff member must replace the temporary password before opening clinic records.
      </p>

      {#if success}
        <div class={styles.success} data-testid="team-created-status" role="status">
          Staff account created for {createdEmail}. They must set a new password at first sign-in.
        </div>
      {/if}

      {#if errorMessage}
        <div class={styles.summary} role="alert">{errorMessage}</div>
      {/if}

      <form method="POST" action="?/create" use:enhance class={styles.form}>
        <Field
          id="team-email"
          name="email"
          type="email"
          label="Email"
          required
          autocomplete="off"
          bind:value={email}
          error={issues.email === 'exists'
            ? 'An account already uses this email.'
            : issues.email === 'invalid'
              ? 'Enter a valid email address.'
              : undefined}
          data-testid="team-email"
        />

        <Field
          id="team-temp-password"
          name="password"
          type="password"
          label="Temporary password"
          required
          autocomplete="new-password"
          hint="At least 8 characters."
          error={issues.password === 'short' ? 'Use at least 8 characters.' : undefined}
          data-testid="team-temp-password"
        />

        <div class={styles.field}>
          <label class={styles.label} for="team-branches">
            Branches
            <span class={styles.required} aria-hidden="true">*</span>
            <span class="sr-only"> (required)</span>
          </label>
          <select
            id="team-branches"
            name="branches"
            data-testid="team-branches"
            multiple
            required
            onchange={(event) => {
              selectedBranches = Array.from(
                event.currentTarget.selectedOptions,
                (option) => option.value
              );
            }}
            class={styles.select}
            aria-invalid={issues.branches ? 'true' : undefined}
            aria-describedby={issues.branches ? 'team-branches-error' : undefined}
          >
            {#each data.branches as branch (branch.id)}
              <option value={branch.id} selected={selectedBranches.includes(branch.id)}>
                {branch.name}{branch.active ? '' : ' (inactive)'}
              </option>
            {/each}
          </select>
          {#if issues.branches}
            <p class={styles.error} id="team-branches-error">Choose at least one branch.</p>
          {/if}
        </div>

        <button type="submit" class={styles.submit} data-testid="team-create-submit">
          Create staff account
        </button>
      </form>
    </section>

    <section aria-labelledby="team-list-title">
      <h2 id="team-list-title">Staff accounts</h2>

      {#if data.members.length === 0}
        <p class={styles.empty}>No staff accounts yet.</p>
      {:else}
        <ul class={styles.members} role="list">
          {#each data.members as member (member.userId)}
            <li class={styles.member}>
              <div class={styles.memberHeader}>
                <span class={styles.memberEmail}>{member.email ?? member.userId}</span>
                <span class={styles.badge}>{member.role}</span>
              </div>
              <p class={styles.muted}>
                {member.active ? 'Active' : 'Inactive'}
                {#if member.passwordChangeRequired}
                  · Temporary password pending
                {/if}
              </p>
              <p class={styles.muted}>
                {member.branchNames.length > 0
                  ? member.branchNames.join(', ')
                  : 'No branch assignments'}
              </p>
            </li>
          {/each}
        </ul>
      {/if}
    </section>
  </div>
</div>
