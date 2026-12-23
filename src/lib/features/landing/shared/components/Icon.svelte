<script lang="ts">
  import { icons, type IconName } from '../lib/icons.ts';

  let {
    name,
    size = 24,
    stroke = 1.6
  }: { name: IconName; size?: number; stroke?: number } = $props();
</script>

<!-- Fixed strings from icons.ts only, never user input. -->
<svg
  aria-hidden="true"
  width={size}
  height={size}
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width={stroke}
  stroke-linecap="round"
  stroke-linejoin="round"
  style="flex: none"
>
  <!-- eslint-disable-next-line svelte/no-at-html-tags -->
  {@html icons[name]}
</svg>
