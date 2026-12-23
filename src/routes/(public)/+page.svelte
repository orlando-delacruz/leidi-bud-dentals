<script lang="ts">
  import { getContext } from 'svelte';
  import type { PageProps } from './$types';
  import { LOCALE_CONTEXT, type LocaleContext } from '#lib/features/locale/locale.ts';
  import styles from '#lib/features/landing/shared/styles/landing.module.css';
  import Opening from '#lib/features/landing/opening/Opening.svelte';
  import TabBar from '#lib/features/landing/shared/components/TabBar.svelte';
  import Hero from '#lib/features/landing/sections/hero/Hero.svelte';
  import HeroHeader from '#lib/features/landing/sections/hero/HeroHeader.svelte';
  import Services from '#lib/features/landing/sections/services/Services.svelte';
  import Branches from '#lib/features/landing/sections/branches/Branches.svelte';
  import Testimonials from '#lib/features/landing/sections/testimonials/Testimonials.svelte';
  import Gallery from '#lib/features/landing/sections/gallery/Gallery.svelte';
  import HowItWorks from '#lib/features/landing/sections/how-it-works/HowItWorks.svelte';
  import Faq from '#lib/features/landing/sections/faq/Faq.svelte';
  import LandingFooter from '#lib/features/landing/sections/footer/LandingFooter.svelte';

  let { data }: PageProps = $props();
  const { t } = getContext<LocaleContext>(LOCALE_CONTEXT);
</script>

<svelte:head>
  <title>{$t.home.title} · Leidi Bud Dentals</title>
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous" />
  <link
    href="https://fonts.googleapis.com/css2?family=Dancing+Script:wght@700&family=Figtree:wght@400;500;600&family=Poppins:wght@600&display=swap"
    rel="stylesheet"
  />
</svelte:head>

<Opening />

<div class="{styles.root} {styles.tabbed}">
  <HeroHeader />
  <Hero />
  <main id="main-content">
    <Services />
    <Branches branches={data.branches} />
    <Testimonials />
    <Gallery />
    <HowItWorks />
    <Faq />
  </main>
  <LandingFooter branches={data.branches} />
  <TabBar />
</div>
