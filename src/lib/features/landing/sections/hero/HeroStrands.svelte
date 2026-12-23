<script lang="ts">
  import styles from './HeroStrands.module.css';
  import { strands } from './strands.ts';
</script>

{#snippet lines()}
  {#each strands as strand (strand.d)}
    <path stroke-width={strand.width} d={strand.d}></path>
  {/each}
{/snippet}

<svg
  class={styles.strands}
  aria-hidden="true"
  viewBox="0 0 1440 800"
  preserveAspectRatio="xMidYMax slice"
>
  <defs>
    <linearGradient id="strand" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#a87c1c" stop-opacity="0"></stop>
      <stop offset=".3" stop-color="#a87c1c" stop-opacity=".1"></stop>
      <stop offset=".55" stop-color="#a87c1c" stop-opacity=".16"></stop>
      <stop offset=".8" stop-color="#a87c1c" stop-opacity=".75"></stop>
      <stop offset="1" stop-color="#a87c1c" stop-opacity=".1"></stop>
    </linearGradient>
  </defs>
  <g fill="none" stroke="url(#strand)">{@render lines()}</g>
  <g fill="none" stroke="url(#strand)" transform="translate(1440 0) scale(-1 1)">
    {@render lines()}
  </g>
</svg>
