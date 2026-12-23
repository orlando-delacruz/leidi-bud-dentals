<svelte:options namespace="svg" />

<script lang="ts">
  import styles from './ChartOverlays.module.css';
  import * as art from './services-art.ts';
  import { chartView } from './treatments.ts';

  let { selected }: { selected: number } = $props();

  const shown = (index: number) => (selected === index ? 1 : 0);
</script>

<g class={styles.late}>
  <g opacity={shown(chartView.fills)} fill="#2fb5c7" stroke="#14798a" stroke-width="1.500">
    {#each art.fills as d (d)}<path {d} />{/each}
  </g>
  <g opacity={shown(chartView.root)}>
    <circle
      cx={art.rootDot.x}
      cy={art.rootDot.y}
      r="7"
      fill="#2fb5c7"
      stroke="#14798a"
      stroke-width="2"
    />
  </g>
  <g opacity={shown(chartView.veneers)} fill="none" stroke-linecap="round">
    <g stroke="#14798a" stroke-width="9">
      {#each art.shells as d (d)}<path {d} />{/each}
    </g>
    <g stroke="#2fb5c7" stroke-width="6">
      {#each art.shells as d (d)}<path {d} />{/each}
    </g>
  </g>
  <g opacity={shown(chartView.braces)}>
    <!-- Fixed generated string, never user input. -->
    <!-- eslint-disable-next-line svelte/no-at-html-tags -->
    {@html art.wireSvg}
  </g>
</g>
