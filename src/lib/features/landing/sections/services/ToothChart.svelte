<script lang="ts">
  import { useCopy } from '../../shared/lib/copy.ts';
  import ChartGums from './ChartGums.svelte';
  import ChartOverlays from './ChartOverlays.svelte';
  import ChartReadout from './ChartReadout.svelte';
  import ChartTeeth from './ChartTeeth.svelte';
  import { copy } from './services.copy.ts';
  import styles from './ToothChart.module.css';
  import { reveal } from '../../shared/lib/reveal.ts';

  let { selected }: { selected: number } = $props();

  const c = useCopy(copy);
  const current = $derived($c.treatments[selected]!);
</script>

<div class={styles.chart} {@attach reveal}>
  <svg
    class={styles.teeth}
    role="img"
    aria-label="{$c.chart} {current.short}: {current.where}"
    viewBox="0 0 500 640"
  >
    <ChartGums {selected} />
    <ChartTeeth {selected} />
    <ChartOverlays {selected} />
  </svg>
  <ChartReadout {selected} />
</div>
