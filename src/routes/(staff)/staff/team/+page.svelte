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
      <p>Staff accounts and the branches they can open.</p>
    </div>
  </header>

  {#if data.unavailable}
    <div class={styles.summary} role="alert">
      Account setup is unavailable. Check the server environment.
    </div>
  {:else}
    <div class={styles.split}>
      <div class={styles.stack}>
        <section class={styles.card} aria-labelledby="team-list-title">
          <header class={styles.cardHead}>
            <h2 id="team-list-title">Staff accounts</h2>
            <span class={styles.muted}>{data.members.length} accounts</span>
          </header>

          {#if data.members.length === 0}
            <p class={styles.muted}>No staff accounts yet.</p>
          {:else}
            <div class={styles.memberHead} aria-hidden="true">
              <span>Account</span><span>Role</span><span>Branches</span><span>Status</span>
            </div>
            <ul class={styles.members} role="list">
              {#each data.members as member (member.userId)}
                <li>
                  <span class={styles.avatar} aria-hidden="true">
                    {(member.email ?? '?').slice(0, 1)}
                  </span>
                  <span class={styles.email}>{member.email ?? member.userId}</span>
                  <span class={styles.role}>{member.role}</span>
                  <span>
                    {member.role === 'owner'
                      ? 'All branches'
                      : member.branchNames.length > 0
                        ? member.branchNames.join(', ')
                        : 'No branch assignments'}
                  </span>
                  <span
                    class="{styles.badge} {!member.active
                      ? ''
                      : member.passwordChangeRequired
                        ? styles.waiting
                        : styles.active}"
                  >
                    {!member.active
                      ? 'Inactive'
                      : member.passwordChangeRequired
                        ? 'New password needed'
                        : 'Active'}
                  </span>
                </li>
              {/each}
            </ul>
          {/if}
        </section>

        <section class={styles.card} aria-labelledby="roles-title">
          <h2 id="roles-title">What each role can do</h2>
          <table class={styles.roles}>
            <thead>
              <tr><th scope="col">Task</th><th scope="col">Owner</th><th scope="col">Staff</th></tr>
            </thead>
            <tbody>
              {#each [['Manage visits', true], ['Close a date', true], ['Reopen a date', false], ['Add staff accounts', false], ['Change hours and services', false]] as [task, staff] (task)}
                <tr><th scope="row">{task}</th><td>Yes</td><td>{staff ? 'Yes' : 'No'}</td></tr>
              {/each}
            </tbody>
          </table>
          <p class={styles.muted}>Staff see only the branches they are assigned to.</p>
        </section>
      </div>

      <section class={styles.card} aria-labelledby="team-add-title">
        <h2 id="team-add-title">Add staff</h2>
        <p class={styles.muted}>They set their own password the first time they sign in.</p>

        {#if success && createdEmail}
          <div class={styles.success} role="status" data-testid="team-created-status">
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

          <fieldset
            class={styles.checks}
            data-testid="team-branches"
            aria-describedby={issues.branches ? 'team-branches-error' : undefined}
          >
            <legend>Branches</legend>
            {#each data.branches as branch (branch.id)}
              <label class={styles.check}>
                <input
                  type="checkbox"
                  name="branches"
                  value={branch.id}
                  bind:group={selectedBranches}
                />
                {branch.name}{branch.active ? '' : ' (inactive)'}
              </label>
            {/each}
          </fieldset>
          {#if issues.branches}
            <p class={styles.error} id="team-branches-error">Choose at least one branch.</p>
          {/if}

          <button type="submit" class={styles.submit} data-testid="team-create-submit">
            Add staff
          </button>
        </form>
      </section>
    </div>
  {/if}
</div>
