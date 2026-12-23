<script lang="ts">
  import { page } from '$app/state';
  import { resolve } from '$app/paths';
  import { enhance } from '$app/forms';
  import type { LayoutProps } from './$types';
  import { clearScheduleSnapshot } from '#lib/features/calendar/offline-schedule.ts';
  import styles from '#lib/features/staff/Staff.module.css';

  let { data, children }: LayoutProps = $props();

  // The sign-in page draws its own full-screen header.
  const loginScreen = $derived(page.url.pathname === '/staff/login');
  const authScreen = $derived(
    page.url.pathname === '/staff/login' || page.url.pathname === '/staff/password'
  );
  const appScreen = $derived(Boolean(data.email) && !authScreen);
</script>

<div class={styles.shell}>
  {#if !loginScreen}
    <header class={styles.header}>
      <div class={styles.brandGroup}>
        <a class={styles.brand} href={resolve('/(public)')}>Leidi Bud Dentals</a>
        <span class={styles.panelLabel}>Staff panel</span>
      </div>

      {#if appScreen}
        <div class={styles.headerRight}>
          {#if data.isOwner}
            <nav class={styles.nav} aria-label="Staff">
              <a href={resolve('/(staff)/staff/appointments')}>Calendar</a>
              <a href={resolve('/(staff)/staff/closures')}>Closures</a>
              <a href={resolve('/(public)/offline')}>Offline</a>
              <a href={resolve('/(staff)/staff/team')}>Team</a>
              <a href={resolve('/(staff)/staff/settings')}>Settings</a>
            </nav>
          {:else}
            <nav class={styles.nav} aria-label="Staff">
              <a href={resolve('/(staff)/staff/appointments')}>Calendar</a>
              <a href={resolve('/(staff)/staff/closures')}>Closures</a>
              <a href={resolve('/(public)/offline')}>Offline</a>
            </nav>
          {/if}

          <span class={styles.account}>
            {data.email}{#if data.role}
              · {data.role}{/if}
          </span>

          <form
            method="POST"
            action={resolve('/(staff)/staff/logout')}
            use:enhance={() => {
              return async ({ update }) => {
                await clearScheduleSnapshot().catch(() => undefined);
                await update();
              };
            }}
          >
            <button class={styles.signout} type="submit" data-testid="staff-signout">
              Sign out
            </button>
          </form>
        </div>
      {/if}
    </header>
  {/if}

  <main class={styles.main}>
    {@render children()}
  </main>
</div>
