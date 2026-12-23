<script lang="ts">
  import { enhance } from '$app/forms';
  import type { PageProps } from './$types';
  import Field from '#lib/components/Field.svelte';
  import styles from '#lib/features/staff/Staff.module.css';

  let { form }: PageProps = $props();

  const messages: Record<string, string> = {
    session_expired: 'Sign in again to change your password.',
    password_rejected: 'Choose a different password and try again.',
    gate_retry: 'Your password changed, but access could not be unlocked. Try again.',
    temporarily_unavailable: 'Password setup is temporarily unavailable. Try again.'
  };

  const errorMessage = $derived(
    form && 'formError' in form && form.formError
      ? (messages[form.formError] ?? messages.temporarily_unavailable)
      : null
  );
  const fields = $derived(form && 'fields' in form ? (form.fields as Record<string, string>) : {});
</script>

<svelte:head>
  <title>Set a permanent password · Leidi Bud Dentals</title>
</svelte:head>

<div class={styles.authPage}>
  <section class={styles.card}>
    <h1>Set a permanent password</h1>
    <p class={styles.intro}>Replace the temporary password before opening clinic records.</p>

    {#if errorMessage}
      <div class={styles.summary} role="alert">{errorMessage}</div>
    {/if}

    <form method="POST" use:enhance class={styles.form}>
      <Field
        id="staff-new-password"
        name="newPassword"
        type="password"
        label="New password"
        required
        autocomplete="new-password"
        hint="Use at least 8 characters."
        error={fields.newPassword === 'short' ? 'Use at least 8 characters.' : undefined}
        data-testid="staff-new-password"
      />

      <Field
        id="staff-confirm-password"
        name="confirmPassword"
        type="password"
        label="Confirm new password"
        required
        autocomplete="new-password"
        error={fields.confirmPassword === 'mismatch' ? 'Passwords do not match.' : undefined}
        data-testid="staff-confirm-password"
      />

      <button type="submit" class={styles.submit} data-testid="staff-password-submit">
        Save password
      </button>
    </form>
  </section>
</div>
