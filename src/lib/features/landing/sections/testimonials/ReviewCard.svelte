<script lang="ts">
  import Stars from '../../shared/components/Stars.svelte';
  import ReviewAuthor from './ReviewAuthor.svelte';
  import type { reviews } from './Testimonials.copy.ts';
  import styles from './ReviewCard.module.css';

  type Props = {
    review: (typeof reviews)[number];
    offset: number;
    starsLabel: string;
    anonymous: string;
    patient: string;
  };

  let { review, offset, starsLabel, anonymous, patient }: Props = $props();
</script>

<figure class={styles.card} data-off={offset} aria-hidden={offset !== 0}>
  <!-- UNCONFIRMED: clinic must verify consent/accuracy before deploy -->
  <Stars label={starsLabel} size={28} />
  <blockquote class={styles.quote} lang={review.lang}>
    <p class={styles.quoteTitle}>“{review.title}”</p>
    <p class={styles.quoteText}>{review.quote}</p>
  </blockquote>
  <ReviewAuthor name={review.name} {anonymous} {patient} />
</figure>
