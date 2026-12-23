<script lang="ts">
  import { getContext } from 'svelte';
  import { useContact } from '#lib/features/clinic/contact.ts';
  import LandingFooter from '#lib/features/landing/sections/footer/LandingFooter.svelte';
  import HeroHeader from '#lib/features/landing/sections/hero/HeroHeader.svelte';
  import landing from '#lib/features/landing/shared/styles/landing.module.css';
  import { LOCALE_CONTEXT, type Locale, type LocaleContext } from '#lib/features/locale/locale.ts';
  import type { PublicBranch } from '#lib/server/public-clinic.ts';
  import type { LegalDoc } from './legal.copy.ts';
  import styles from './LegalPage.module.css';

  let { copy, branches }: { copy: Record<Locale, LegalDoc>; branches: PublicBranch[] } = $props();
  const contact = useContact();
  const { locale } = getContext<LocaleContext>(LOCALE_CONTEXT);
  const doc = $derived(copy[$locale]);
</script>

<svelte:head>
  <title>{doc.title} · Leidi Bud Dentals</title>
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous" />
  <link
    href="https://fonts.googleapis.com/css2?family=Dancing+Script:wght@700&family=Figtree:wght@400;500;600&family=Poppins:wght@600&display=swap"
    rel="stylesheet"
  />
</svelte:head>

<div class={landing.root}>
  <HeroHeader />
  <main id="main-content">
    <div class={styles.band}>
      <div class={styles.wrap}>
        <h1>{doc.title}</h1>
        <p class={styles.draft}>{doc.draft}</p>
      </div>
    </div>
    <article class="{styles.wrap} {styles.page}">
      {#each doc.sections as section (section.heading)}
        <h2>{section.heading}</h2>
        <p>{section.text}</p>
      {/each}
      <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- email link -->
      <p><a href="mailto:{contact.email}">{contact.email}</a></p>
    </article>
  </main>
  <LandingFooter {branches} banner={false} />
</div>
