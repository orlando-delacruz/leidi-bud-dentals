<script lang="ts">
  import { crown, lines, tooth } from '#lib/features/landing/opening/opening.art.ts';

  /** `sheen` is the class of a light band that sweeps across the tooth once. */
  let { class: className, sheen }: { class?: string; sheen?: string } = $props();

  const id = $props.id();
</script>

<svg aria-hidden="true" class={className} viewBox="0 0 200 336">
  <defs>
    <linearGradient id="{id}-gold" gradientUnits="userSpaceOnUse" x1="20" y1="10" x2="180" y2="320">
      <stop offset="0" stop-color="#fff0c4" />
      <stop offset=".3" stop-color="#dcb055" />
      <stop offset=".55" stop-color="#fbe6ad" />
      <stop offset="1" stop-color="#b17f22" />
    </linearGradient>
    <linearGradient id="{id}-enamel" x1="0" y1="0" x2=".7" y2="1">
      <stop offset="0" stop-color="#a87a22" />
      <stop offset=".5" stop-color="#6d4a0a" />
      <stop offset="1" stop-color="#3a2604" />
    </linearGradient>
    {#if sheen}
      <linearGradient id="{id}-shine">
        <stop offset="0" stop-color="#fff" stop-opacity="0" />
        <stop offset=".5" stop-color="#fff3cf" stop-opacity=".5" />
        <stop offset="1" stop-color="#fff" stop-opacity="0" />
      </linearGradient>
      <clipPath id="{id}-tooth"><path d={tooth} /></clipPath>
    {/if}
  </defs>
  <path d={tooth} fill="url(#{id}-enamel)" />
  <path d={lines} fill="url(#{id}-gold)" />
  <path d={crown} fill="url(#{id}-gold)" />
  {#if sheen}
    <g clip-path="url(#{id}-tooth)">
      <rect class={sheen} x="0" y="90" width="70" height="250" fill="url(#{id}-shine)" />
    </g>
  {/if}
</svg>
