<script lang="ts">
  import type { HTMLInputAttributes } from 'svelte/elements';
  import styles from './Staff.module.css';

  let { label, ...rest }: HTMLInputAttributes & { label: string } = $props();
</script>

<span class={styles.switch}>
  <input type="checkbox" role="switch" aria-label={label} {...rest} />
  <i aria-hidden="true"></i>
</span>
