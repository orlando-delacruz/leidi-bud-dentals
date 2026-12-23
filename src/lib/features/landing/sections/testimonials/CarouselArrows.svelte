<script lang="ts">
  import styles from './CarouselArrows.module.css';

  type Props = { previous: string; next: string; onstep: (by: number) => void };

  let { previous, next, onstep }: Props = $props();
</script>

{#snippet arrow(label: string, by: number, path: string)}
  <button
    data-lift
    type="button"
    class={styles.arrow}
    aria-label={label}
    onclick={() => onstep(by)}
  >
    <svg
      aria-hidden="true"
      width="28"
      height="28"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <path d={path} />
    </svg>
  </button>
{/snippet}

<div class={styles.controls}>
  {@render arrow(previous, -1, 'M14.500 5.500L8 12l6.500 6.500')}
  {@render arrow(next, 1, 'M9.500 5.500L16 12l-6.500 6.500')}
</div>
