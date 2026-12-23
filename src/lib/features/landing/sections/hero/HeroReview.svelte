<script lang="ts">
  import Stars from '../../shared/components/Stars.svelte';
  import { useCopy } from '../../shared/lib/copy.ts';
  import { copy } from './Hero.copy.ts';
  import styles from './HeroReview.module.css';

  const c = useCopy(copy);
</script>

<div class={styles.right}>
  <figure class={styles.review}>
    <Stars label={$c.stars} />
    <blockquote lang="tl">{$c.quote}</blockquote>
    <figcaption>{$c.quoteBy}</figcaption>
  </figure>
</div>
