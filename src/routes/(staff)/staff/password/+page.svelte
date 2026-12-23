<script lang="ts">
  import { enhance } from '$app/forms';
  import type { PageProps } from './$types';
  import LoginBackdrop from '#lib/features/staff/LoginBackdrop.svelte';
  import PasswordField from '#lib/features/staff/PasswordField.svelte';
  import styles from '#lib/features/staff/StaffLogin.module.css';

  let { form }: PageProps = $props();

  let busy = $state(false);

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
  const tooShort = $derived(fields.newPassword === 'short');
  const mismatch = $derived(fields.confirmPassword === 'mismatch');
</script>

<svelte:head>
  <title>Set your password · Leidi Bud Dentals</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous" />
  <link
    rel="stylesheet"
    href="https://fonts.googleapis.com/css2?family=Cinzel:wght@600&family=Figtree:wght@400;500;600&display=swap"
  />
</svelte:head>

<div class={styles.page}>
  <LoginBackdrop />

  <div class={styles.sheet}>
    <div class={styles.content}>
      <div>
        <h1 class={styles.long}><span>Set your password</span></h1>
        <div class={styles.rule} aria-hidden="true"><span></span></div>
        <p class={styles.intro}>Replace the temporary one to continue.</p>
      </div>

      <form
        method="POST"
        class={styles.form}
        use:enhance={() => {
          busy = true;
          return async ({ update }) => {
            await update();
            busy = false;
          };
        }}
      >
        {#if errorMessage}
          <div class={styles.alert} role="alert">
            <span>{errorMessage}</span>
          </div>
        {/if}

        <div>
          <PasswordField
            id="staff-new-password"
            name="newPassword"
            label="New password"
            autocomplete="new-password"
            invalid={tooShort}
            aria-describedby="staff-new-password-hint"
            data-testid="staff-new-password"
          />
          <p
            id="staff-new-password-hint"
            class={tooShort ? styles.fieldError : styles.hint}
            aria-live="polite"
          >
            Use at least 8 characters.
          </p>
        </div>

        <div>
          <PasswordField
            id="staff-confirm-password"
            name="confirmPassword"
            label="Repeat new password"
            autocomplete="new-password"
            invalid={mismatch}
            aria-describedby={mismatch ? 'staff-confirm-password-error' : undefined}
            data-testid="staff-confirm-password"
          />
          {#if mismatch}
            <p id="staff-confirm-password-error" class={styles.fieldError} aria-live="polite">
              Passwords do not match.
            </p>
          {/if}
        </div>

        <button
          type="submit"
          class={styles.submit}
          disabled={busy}
          data-lift
          data-testid="staff-password-submit"
        >
          {busy ? 'Saving' : 'Save password'}
        </button>
      </form>
    </div>
  </div>
</div>
