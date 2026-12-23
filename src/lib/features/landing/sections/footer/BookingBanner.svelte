<script lang="ts">
  import type { PublicBranch } from '#lib/server/public-clinic.ts';
  import smile from '../../assets/smile.webp';
  import SectionHead from '../../shared/components/SectionHead.svelte';
  import { useCopy } from '../../shared/lib/copy.ts';
  import styles from './BookingBanner.module.css';
  import BranchPicker from './BranchPicker.svelte';
  import { copy } from './LandingFooter.copy.ts';
  import { reveal } from '../../shared/lib/reveal.ts';

  let { branches }: { branches: PublicBranch[] } = $props();

  const c = useCopy(copy);
</script>

<section id="book" class={styles.banner} aria-labelledby="book-title" {@attach reveal}>
  <div class={styles.art}>
    <img class={styles.rise} src={smile} alt={$c.smileAlt} width="667" height="731" />
  </div>
  <div class={styles.pitch}>
    <SectionHead
      id="book-title"
      eyebrow={$c.eyebrow}
      title={$c.title}
      description={$c.description}
    />
    <BranchPicker {branches} />
  </div>
</section>
