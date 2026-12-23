<script lang="ts">
  import type { Snippet } from 'svelte';
  import styles from './FooterColumn.module.css';

  let { title, children }: { title: string; children: Snippet } = $props();
</script>

<div class={styles.column}>
  <h3>{title}</h3>
  {@render children()}
</div>
