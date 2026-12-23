<script lang="ts">
  import Brand from '../../shared/components/Brand.svelte';
  import { useCopy } from '../../shared/lib/copy.ts';
  import styles from './FooterAbout.module.css';
  import { copy } from './LandingFooter.copy.ts';
  import SocialLinks from './SocialLinks.svelte';

  const c = useCopy(copy);
</script>

<div class={styles.about}>
  <Brand tagline={$c.brandTag} size="lg" />
  <p>{$c.about}</p>
  <SocialLinks />
</div>
