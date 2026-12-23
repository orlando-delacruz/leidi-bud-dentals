<script lang="ts">
  import { stepArt } from './HowItWorks.art.ts';
  import styles from './StepArt.module.css';

  let { index }: { index: number } = $props();
</script>

<div class={styles.art}>
  <svg
    aria-hidden="true"
    width="150"
    height="150"
    viewBox="0 0 120 120"
    stroke-width="3"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <!-- eslint-disable-next-line svelte/no-at-html-tags -->
    {@html stepArt[index]}
  </svg>
</div>
