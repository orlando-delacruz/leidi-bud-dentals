<script lang="ts">
  import Emblem from './Emblem.svelte';
  import Strands from './Strands.svelte';
  import styles from './LoginBackdrop.module.css';

  /** `caption` is the small word under the clinic name. */
  let { caption }: { caption?: string } = $props();
</script>

<div class={styles.stage}>
  <Strands class={styles.strands} />
  <Emblem class={styles.mark} sheen={styles.sheen} />

  <p class="{styles.wordmark} {caption ? styles.captioned : ''}">
    <span class={styles.name}>Leidi Bud Dentals</span>
    {#if caption}
      <span class={styles.login}>{caption}</span>
    {/if}
  </p>
</div>
