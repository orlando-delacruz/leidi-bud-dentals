<script lang="ts">
  import { page } from '$app/state';
  import { resolve } from '$app/paths';
  import { enhance } from '$app/forms';
  import type { LayoutProps } from './$types';
  import { clearScheduleSnapshot } from '#lib/features/calendar/offline-schedule.ts';
  import Emblem from '#lib/features/staff/Emblem.svelte';
  import NavIcon from '#lib/features/staff/NavIcon.svelte';
  import Strands from '#lib/features/staff/Strands.svelte';
  import styles from '#lib/features/staff/StaffShell.module.css';

  let { data, children }: LayoutProps = $props();

  // Sign-in and password setup draw their own full screen, without the menu.
  const appScreen = $derived(
    Boolean(data.email) &&
      page.url.pathname !== '/staff/login' &&
      page.url.pathname !== '/staff/password'
  );

  const links = $derived([
    { route: '/(staff)/staff/dashboard', icon: 'dashboard', label: 'Dashboard' },
    { route: '/(staff)/staff/appointments', icon: 'calendar', label: 'Calendar' },
    { route: '/(staff)/staff/closures', icon: 'closures', label: 'Closures' },
    { route: '/(public)/offline', icon: 'saved', label: 'Saved schedule' },
    ...(data.isOwner
      ? ([
          { route: '/(staff)/staff/team', icon: 'team', label: 'Team' },
          { route: '/(staff)/staff/settings', icon: 'settings', label: 'Settings' }
        ] as const)
      : [])
  ] as const);
</script>

<svelte:head>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous" />
  <link
    rel="stylesheet"
    href="https://fonts.googleapis.com/css2?family=Cinzel:wght@600&family=Figtree:wght@400;500;600&display=swap"
  />
</svelte:head>

{#if appScreen}
  <div class={styles.app}>
    <header class={styles.side}>
      <Strands class={styles.strands} />

      <a class={styles.brand} href={resolve('/(public)')}>
        <Emblem class={styles.mark} />
        <span class={styles.brandText}>
          <span class={styles.name}>Leidi Bud Dentals</span>
          <span class={styles.panel}>Staff panel</span>
        </span>
      </a>

      <nav class={styles.nav} aria-label="Staff">
        {#each links as link (link.route)}
          <a
            href={resolve(link.route)}
            title={link.label}
            class="{link.icon === 'saved' ? styles.saved : ''} {link.icon === 'team' ||
            link.icon === 'settings'
              ? styles.owner
              : ''}"
            aria-current={page.url.pathname === resolve(link.route) ? 'page' : undefined}
          >
            <NavIcon name={link.icon} />
            <span class={styles.label}>{link.label}</span>
          </a>
        {/each}
      </nav>

      <div class={styles.account}>
        <p class={styles.who}>
          <strong>{data.role ?? 'Staff'}</strong>
          {data.email}
        </p>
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
          <button
            class={styles.signout}
            type="submit"
            aria-label="Sign out"
            title="Sign out"
            data-testid="staff-signout"
          >
            <NavIcon name="signOut" />
          </button>
        </form>
      </div>
    </header>

    <main class={styles.main}>
      {@render children()}
    </main>
  </div>
{:else}
  <main>
    {@render children()}
  </main>
{/if}
