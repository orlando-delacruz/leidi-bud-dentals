<script lang="ts">
  import CarouselArrows from '../testimonials/CarouselArrows.svelte';
  import type { cards } from './gallery.ts';
  import styles from './GalleryLightbox.module.css';

  type Props = {
    card: (typeof cards)[number];
    label: string;
    close: string;
    previous: string;
    next: string;
    onstep: (by: number) => void;
    onclose: () => void;
  };

  let { card, label, close, previous, next, onstep, onclose }: Props = $props();

  function show(dialog: HTMLDialogElement) {
    dialog.showModal();
    let start = 0;
    const down = (event: TouchEvent) => (start = event.touches[0]!.clientX);
    const up = (event: TouchEvent) => {
      const moved = event.changedTouches[0]!.clientX - start;
      if (Math.abs(moved) > 50) onstep(moved < 0 ? 1 : -1);
    };
    const key = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') onstep(1);
      if (event.key === 'ArrowLeft') onstep(-1);
    };
    // A press beside the photo lands on the dialog itself.
    const outside = (event: MouseEvent) => event.target === dialog && dialog.close();
    dialog.addEventListener('touchstart', down, { passive: true });
    dialog.addEventListener('touchend', up);
    dialog.addEventListener('keydown', key);
    dialog.addEventListener('click', outside);
    return () => {
      dialog.removeEventListener('touchstart', down);
      dialog.removeEventListener('touchend', up);
      dialog.removeEventListener('keydown', key);
      dialog.removeEventListener('click', outside);
    };
  }
</script>

<dialog class={styles.dialog} aria-label={label} {onclose} {@attach show}>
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
  <img class={styles.photo} src={card.src} alt={label} />
  <CarouselArrows {previous} {next} {onstep} />
</dialog>
