<svelte:options namespace="svg" />

<script lang="ts">
  import styles from './ChartGums.module.css';
  import * as art from './services-art.ts';
  import { chartView } from './treatments.ts';

  let { selected }: { selected: number } = $props();
</script>

<g class={styles.gumg}>
  <g fill="none" stroke="#f4c6bb" stroke-width="60" stroke-linecap="round" stroke-linejoin="round">
    <path d={art.gumUpper} />
    <path d={art.gumLower} opacity={selected === chartView.dentures ? 0 : 1} />
  </g>
  <g
    opacity={selected === chartView.dentures ? 1 : 0}
    fill="none"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <path d={art.lowerBase} stroke="#14798a" stroke-width="68" />
    <path d={art.lowerBase} stroke="#ee9d90" stroke-width="63" />
  </g>
  <g
    opacity={selected === chartView.crowns ? 1 : 0}
    fill="none"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <path d={art.rootLine} stroke="#14798a" stroke-width="25" />
  </g>
</g>
