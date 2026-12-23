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
    readMore: string;
    openLabel: string;
    onopen: () => void;
  };

  let { review, offset, starsLabel, anonymous, patient, readMore, openLabel, onopen }: Props =
    $props();

  // A long quote is cut mid-word if need be, so "… Read more" ends the second line without a gap.
  function fitQuote(paragraph: HTMLElement) {
    const [text, more] = paragraph.querySelectorAll('span');
    const full = review.quote;
    void readMore; // Fit again when the language changes the label.

    const fits = () => paragraph.scrollHeight <= paragraph.clientHeight + 1;
    const measure = () => {
      text!.textContent = full;
      more!.hidden = true;
      if (fits()) return;
      more!.hidden = false;
      let low = 0;
      let high = full.length;
      while (low < high) {
        const middle = Math.ceil((low + high) / 2);
        text!.textContent = full.slice(0, middle).trimEnd();
        if (fits()) low = middle;
        else high = middle - 1;
      }
      text!.textContent = full.slice(0, low).replace(/[\s,.;:!?]+$/, '');
    };

    const observer = new ResizeObserver(measure);
    observer.observe(paragraph);
    // The web font arriving changes the line breaks but not the box.
    void document.fonts.ready.then(measure);
    return () => observer.disconnect();
  }
</script>

<figure class={styles.card} data-off={offset} aria-hidden={offset !== 0}>
  <!-- UNCONFIRMED: clinic must verify consent/accuracy before deploy -->
  <Stars label={starsLabel} size={28} />
  <blockquote class={styles.quote} lang={review.lang}>
    <p class={styles.quoteTitle}>“{review.title}”</p>
    <p class={styles.quoteText} {@attach fitQuote}>
      <!-- prettier-ignore -->
      <span>{review.quote}</span><span class={styles.more} aria-hidden="true" hidden>
        … <b>{readMore}</b>
      </span>
    </p>
  </blockquote>
  <ReviewAuthor name={review.name} {anonymous} {patient} />
  <button
    type="button"
    class={styles.open}
    aria-label="{openLabel}: {review.title}"
    tabindex={offset === 0 ? 0 : -1}
    onclick={onopen}
  ></button>
</figure>
