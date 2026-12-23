<script lang="ts">
  import { useCopy } from '../../shared/lib/copy.ts';
  import styles from './ChartReadout.module.css';
  import * as art from './services-art.ts';
  import { copy } from './services.copy.ts';

  let { selected }: { selected: number } = $props();

  const c = useCopy(copy);
  const current = $derived($c.treatments[selected]!);
</script>

<div class="{styles.late} {styles.caption}" aria-live="polite">
  <svg class={styles.closeup} aria-hidden="true" viewBox="0 0 200 170">
    <!-- Fixed generated string, never user input. -->
    <!-- eslint-disable-next-line svelte/no-at-html-tags -->
    {@html art.closeups[selected]}
  </svg>
  <div class={styles.short}>{current.short}</div>
  <div class={styles.where}>{current.where}</div>
</div>
