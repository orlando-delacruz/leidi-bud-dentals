<script lang="ts">
  import { initials } from './carousel.ts';
  import styles from './ReviewAuthor.module.css';

  let { name, anonymous, patient }: { name: string; anonymous: string; patient: string } = $props();
</script>

<!-- The parent <figure> is in ReviewCard. -->
<!-- svelte-ignore a11y_figcaption_parent -->
<figcaption class={styles.who}>
  <span class={styles.avatar} aria-hidden="true">
    {#if name}
      {initials(name)}
    {:else}
      <svg width="30" height="30" viewBox="0 0 24 24" fill="currentColor">
        <circle cx="12" cy="8" r="4.200" />
        <path d="M3.500 21c.6-4.800 4-7.300 8.500-7.300s7.900 2.500 8.500 7.300z" />
      </svg>
    {/if}
  </span>
  <span>
    <span class={styles.name}>{name || anonymous}</span>
    <span class={styles.role}>{patient}</span>
  </span>
</figcaption>
