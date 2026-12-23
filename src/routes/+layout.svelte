<script lang="ts">
  import { onMount, type Snippet } from 'svelte';
  import '#lib/styles/tokens.css';
  import '#lib/styles/base.css';

  let { children }: { children: Snippet } = $props();

  onMount(() => {
    document.documentElement.dataset.hydrated = 'true';
  });
</script>

{@render children()}
