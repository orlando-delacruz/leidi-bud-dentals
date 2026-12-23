<script lang="ts">
  import { town } from './HowItWorks.art.ts';
  import styles from './TownScene.module.css';
  import { reveal } from '../../shared/lib/reveal.ts';

  let { label }: { label: string } = $props();
</script>

<div class={styles.town} {@attach reveal}>
  <svg role="img" aria-label={label} viewBox="0 0 1200 330">
    <!-- eslint-disable-next-line svelte/no-at-html-tags -->
    {@html town}
  </svg>
</div>
