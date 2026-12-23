<svelte:options namespace="svg" />

<script lang="ts">
  import styles from './ChartTeeth.module.css';
  import * as art from './services-art.ts';
  import { scatter, toothLook } from './tooth-chart.ts';

  let { selected }: { selected: number } = $props();
</script>

{#each art.teeth as tooth (tooth.key)}
  {@const look = toothLook(tooth.key, selected)}
  <g class={styles.tk} style={scatter(tooth.key)} opacity={look.opacity}>
    <path d={tooth.d} fill={look.fill} stroke={look.stroke} stroke-width="1.600" />
    <path
      d={tooth.fissure}
      fill="none"
      stroke="#2b1d05"
      stroke-opacity=".32"
      stroke-width="1.800"
      stroke-linecap="round"
    />
  </g>
{/each}
