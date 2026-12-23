<script lang="ts">
  import { resolve } from '$app/paths';
  import { page } from '$app/state';
  import LocaleMenu from '#lib/features/locale/LocaleMenu.svelte';
  import Brand from '../../shared/components/Brand.svelte';
  import Button from '../../shared/components/Button.svelte';
  import { pageSections } from '../../shared/lib/clinic.ts';
  import { useCopy } from '../../shared/lib/copy.ts';
  import { copy } from './Hero.copy.ts';
  import styles from './HeroHeader.module.css';

  const c = useCopy(copy);

  // Section links jump in place on the landing page, and lead back to it from elsewhere.
  const home = $derived(page.route.id === '/(public)' ? '' : resolve('/(public)'));

  // Clear over the hero; a floating pill once the page has moved.
  let scrollY = $state(0);
  const floating = $derived(scrollY > 24);
</script>

<svelte:window bind:scrollY />

<header class="{styles.header} {floating ? styles.floating : ''} {home ? '' : styles.landing}">
  <div class={styles.bar}>
    <a class={styles.brand} href={resolve('/(public)')} aria-label="Leidi Bud Dentals">
      <Brand tagline={$c.brandTag} />
    </a>
    <nav class={styles.nav} aria-label={$c.navLabel}>
      {#each pageSections as id (id)}
        <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved above -->
        <a href="{home}#{id}">{$c.nav[id]}</a>
      {/each}
    </nav>
    <LocaleMenu />
    {#if page.route.id !== '/(public)/book'}
      <Button class={styles.headBook} icon="cal" href={resolve('/(public)/book')}>
        {$c.book}
      </Button>
    {/if}
  </div>
</header>
