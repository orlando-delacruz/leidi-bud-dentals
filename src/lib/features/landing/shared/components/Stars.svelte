<script lang="ts">
  import styles from './Stars.module.css';

  let { label, size = 20 }: { label: string; size?: number } = $props();
</script>

<div class={styles.stars} role="img" aria-label={label}>
  {#each [1, 2, 3, 4, 5] as star (star)}
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="#f5a623">
      <path
        d="M12 1.800l3.100 6.600 7.100.9-5.200 5 1.300 7.200L12 18l-6.300 3.500L7 14.300l-5.200-5 7.100-.9z"
      ></path>
    </svg>
  {/each}
</div>
