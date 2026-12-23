<script lang="ts">
  import { getContext } from 'svelte';
  import { LOCALE_CONTEXT, type LocaleContext } from '#lib/features/locale/locale.ts';
  import styles from './Hero.module.css';
  import HeroIntro from './HeroIntro.svelte';
  import HeroPortrait from './HeroPortrait.svelte';
  import HeroReview from './HeroReview.svelte';
  import HeroStrands from './HeroStrands.svelte';
  import HeroTitle from './HeroTitle.svelte';

  const { locale } = getContext<LocaleContext>(LOCALE_CONTEXT);
</script>

<div id="top" class={styles.hero}>
  <HeroStrands />
  <div class="{styles.grid} {$locale === 'tl' ? styles.tl : ''}">
    <HeroTitle />
    <HeroIntro />
    <HeroPortrait />
    <HeroReview />
  </div>
</div>
