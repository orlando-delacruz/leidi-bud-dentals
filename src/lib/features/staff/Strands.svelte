<script lang="ts">
  let { class: className }: { class?: string } = $props();

  const strands = Array.from({ length: 15 }, (_, i) => [i + 1, -(i + 1)]).flat();
</script>

<!-- The fine gold lines behind the clinic emblem. -->
<svg aria-hidden="true" class={className} viewBox="0 0 1000 1000" preserveAspectRatio="none">
  {#each strands as n (n)}
    <path
      vector-effect="non-scaling-stroke"
      d="M{500 + n * 6} 0C{500 + n * 12} 300 {500 + n * 40} 420 {500 + n * 75} 1000"
    />
  {/each}
</svg>
