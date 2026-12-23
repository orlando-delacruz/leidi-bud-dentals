<script lang="ts">
  import { enhance } from '$app/forms';
  import { resolve } from '$app/paths';
  import type { PageProps } from './$types';
  import LoginBackdrop from '#lib/features/staff/LoginBackdrop.svelte';
  import styles from '#lib/features/staff/StaffLogin.module.css';

  let { form }: PageProps = $props();

  let showPassword = $state(false);
  let busy = $state(false);

  const messages: Record<string, string> = {
    invalid_credentials: 'Wrong email or password.',
    access_denied:
      'This account cannot access the staff panel. Ask the owner to check your access.',
    temporarily_unavailable: 'Sign-in is temporarily unavailable. Try again.'
  };

  const errorMessage = $derived(
    form && 'formError' in form
      ? (messages[form.formError] ?? messages.temporarily_unavailable)
      : null
  );
  const badCredentials = $derived(
    Boolean(form && 'formError' in form && form.formError === 'invalid_credentials')
  );
</script>

<svelte:head>
  <title>Staff sign in · Leidi Bud Dentals</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous" />
  <link
    rel="stylesheet"
    href="https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600&family=Cinzel:wght@600&display=swap"
  />
</svelte:head>

<div class={styles.page}>
  <LoginBackdrop />

  <div class={styles.sheet}>
    <div class={styles.content}>
      <div>
        <h1><span>Staff sign in</span></h1>
        <div class={styles.rule} aria-hidden="true"><span></span></div>
        <p class={styles.intro}>Use your clinic account.</p>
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
          <div class={styles.alert} id="staff-login-error" role="alert">
            <svg class={styles.icon} viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 7.5v5M12 16.2v.1" />
            </svg>
            <span>{errorMessage}</span>
          </div>
        {/if}

        <div class={styles.field}>
          <label for="staff-email">Email</label>
          <div class="{styles.box} {badCredentials ? styles.invalid : ''}">
            <svg class={styles.icon} viewBox="0 0 24 24" aria-hidden="true">
              <rect x="3" y="5" width="18" height="14" rx="3" />
              <path d="m4 7.5 8 6 8-6" />
            </svg>
            <input
              id="staff-email"
              name="email"
              type="email"
              required
              autocomplete="username"
              placeholder="you@example.com"
              value={form && 'email' in form ? (form.email ?? '') : ''}
              aria-invalid={badCredentials ? 'true' : undefined}
              aria-describedby={badCredentials ? 'staff-login-error' : undefined}
              data-testid="staff-login-email"
            />
          </div>
        </div>

        <div class={styles.field}>
          <label for="staff-password">Password</label>
          <div class="{styles.box} {badCredentials ? styles.invalid : ''}">
            <svg class={styles.icon} viewBox="0 0 24 24" aria-hidden="true">
              <rect x="5" y="10.5" width="14" height="10" rx="3" />
              <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
            </svg>
            <input
              id="staff-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              required
              autocomplete="current-password"
              placeholder="Your password"
              aria-invalid={badCredentials ? 'true' : undefined}
              aria-describedby={badCredentials ? 'staff-login-error' : undefined}
              data-testid="staff-login-password"
            />
            <button
              type="button"
              class={styles.reveal}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              onclick={() => (showPassword = !showPassword)}
            >
              <svg class={styles.icon} viewBox="0 0 24 24" aria-hidden="true">
                <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
                <circle cx="12" cy="12" r="3" />
                {#if showPassword}<path d="m4 4 16 16" />{/if}
              </svg>
            </button>
          </div>
        </div>

        <button
          type="submit"
          class={styles.submit}
          disabled={busy}
          data-lift
          data-testid="staff-login-submit"
        >
          {#if busy}
            <svg class="{styles.icon} {styles.spin}" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 3a9 9 0 1 0 9 9" />
            </svg>
            Signing in
          {:else}
            Sign in
            <svg class={styles.icon} viewBox="0 0 24 24" aria-hidden="true">
              <path d="M14 4h3a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3h-3M4 12h11M11 8l4 4-4 4" />
            </svg>
          {/if}
        </button>
      </form>

      <div class={styles.help}>
        <span class={styles.key}>
          <svg class={styles.icon} viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="8" cy="15.5" r="4.5" />
            <path d="M11.3 12.2 19.5 4M15.5 8l3 3" />
          </svg>
        </span>
        <p><strong>Can’t sign in?</strong> Ask the clinic owner.</p>
      </div>
    </div>

    <a class={styles.back} href={resolve('/(public)')}>
      <svg class={styles.icon} viewBox="0 0 24 24" aria-hidden="true">
        <path d="M19 12H5M11 6l-6 6 6 6" />
      </svg>
      Back to website
    </a>
  </div>
</div>
