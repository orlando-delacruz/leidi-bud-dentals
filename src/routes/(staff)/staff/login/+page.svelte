<script lang="ts">
  import { enhance } from '$app/forms';
  import type { PageProps } from './$types';
  import Field from '#lib/components/Field.svelte';
  import styles from '#lib/features/staff/Staff.module.css';

  let { form }: PageProps = $props();

  const messages: Record<string, string> = {
    invalid_credentials: 'Email or password is incorrect.',
    access_denied:
      'This account cannot access the staff panel. Ask the owner to check your access.',
    temporarily_unavailable: 'Sign-in is temporarily unavailable. Try again.'
  };

  const errorMessage = $derived(
    form && 'formError' in form
      ? (messages[form.formError] ?? messages.temporarily_unavailable)
      : null
  );
</script>

<svelte:head>
  <title>Staff sign in · Leidi Bud Dentals</title>
</svelte:head>

<div class={styles.authPage}>
  <section class={styles.card}>
    <h1>Staff sign in</h1>
    <p class={styles.intro}>Use the account the clinic owner created for you.</p>

    {#if errorMessage}
      <div class={styles.summary} role="alert">{errorMessage}</div>
    {/if}

    <form method="POST" use:enhance class={styles.form}>
      <Field
        id="staff-email"
        name="email"
        type="email"
        label="Email"
        required
        autocomplete="username"
        value={form && 'email' in form ? (form.email ?? '') : ''}
        data-testid="staff-login-email"
      />

      <Field
        id="staff-password"
        name="password"
        type="password"
        label="Password"
        required
        autocomplete="current-password"
        data-testid="staff-login-password"
      />

      <button type="submit" class={styles.submit} data-testid="staff-login-submit">
        Sign in
      </button>
    </form>
  </section>
</div>
