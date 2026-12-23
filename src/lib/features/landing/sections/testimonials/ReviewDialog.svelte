<script lang="ts">
  import Stars from '../../shared/components/Stars.svelte';
  import CarouselArrows from './CarouselArrows.svelte';
  import ReviewAuthor from './ReviewAuthor.svelte';
  import type { reviews } from './Testimonials.copy.ts';
  import styles from './ReviewDialog.module.css';

  type Props = {
    review: (typeof reviews)[number];
    starsLabel: string;
    anonymous: string;
    patient: string;
    close: string;
    previous: string;
    next: string;
    onstep: (by: number) => void;
    onclose: () => void;
  };

  let { review, starsLabel, anonymous, patient, close, previous, next, onstep, onclose }: Props =
    $props();

  function show(dialog: HTMLDialogElement) {
    dialog.showModal();
    // A press on the dark backdrop lands on the dialog itself.
    const outside = (event: MouseEvent) => event.target === dialog && dialog.close();
    dialog.addEventListener('click', outside);
    return () => dialog.removeEventListener('click', outside);
  }
</script>

<dialog class={styles.dialog} aria-labelledby="review-title" {onclose} {@attach show}>
  <figure class={styles.body}>
    <form method="dialog">
      <button class={styles.close} aria-label={close}>
        <svg
          aria-hidden="true"
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
        >
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </form>
    <Stars label={starsLabel} size={28} />
    <blockquote lang={review.lang} aria-live="polite">
      <p id="review-title" class={styles.title}>“{review.title}”</p>
      <p class={styles.text}>{review.quote}</p>
    </blockquote>
    <ReviewAuthor name={review.name} {anonymous} {patient} />
    <CarouselArrows {previous} {next} {onstep} />
  </figure>
</dialog>
