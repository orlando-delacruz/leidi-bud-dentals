<script lang="ts">
  import SectionHead from '../../shared/components/SectionHead.svelte';
  import { useCopy } from '../../shared/lib/copy.ts';
  import landing from '../../shared/styles/landing.module.css';
  import CarouselArrows from './CarouselArrows.svelte';
  import ReviewCard from './ReviewCard.svelte';
  import { offset, step } from './carousel.ts';
  import { copy, reviews } from './Testimonials.copy.ts';
  import styles from './Testimonials.module.css';
  import { reveal } from '../../shared/lib/reveal.ts';

  const c = useCopy(copy);
  const total = reviews.length;
  let current = $state(0);
</script>

<section id="patients" class="{landing.section} {styles.section}" data-sec="">
  <div class={landing.wrap}>
    <SectionHead eyebrow={$c.eyebrow} title={$c.title} description={$c.description} center />
    <div
      class={styles.carousel}
      role="group"
      aria-roledescription={$c.roleDescription}
      aria-label={$c.carousel}
      {@attach reveal}
    >
      <div class={styles.stack} aria-live="polite">
        {#each reviews as review, index (review.title)}
          <ReviewCard
            {review}
            offset={offset(index, current, total)}
            starsLabel={$c.stars}
            anonymous={$c.anonymous}
            patient={$c.patient}
          />
        {/each}
      </div>
      <CarouselArrows
        previous={$c.previous}
        next={$c.next}
        onstep={(by) => (current = step(current, by, total))}
      />
    </div>
  </div>
</section>
