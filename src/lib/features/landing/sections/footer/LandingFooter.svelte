<script lang="ts">
  import type { PublicBranch } from '#lib/server/public-clinic.ts';
  import landing from '../../shared/styles/landing.module.css';
  import BookingBanner from './BookingBanner.svelte';
  import FooterAbout from './FooterAbout.svelte';
  import FooterLinks from './FooterLinks.svelte';
  import InstallHelp from './InstallHelp.svelte';
  import styles from './LandingFooter.module.css';
  import LegalBar from './LegalBar.svelte';

  // The booking page leaves out the banner that invites people to book.
  let { branches, banner = true }: { branches: PublicBranch[]; banner?: boolean } = $props();
</script>

<footer class="{landing.section} {styles.foot} {banner ? '' : styles.plain}" data-sec="keep">
  <div class={styles.inner}>
    {#if banner}
      <BookingBanner {branches} />
    {/if}
    <div class={styles.card}>
      <div class={styles.columns}>
        <FooterAbout />
        <FooterLinks {branches} />
      </div>
      <InstallHelp />
      <LegalBar />
    </div>
  </div>
</footer>
