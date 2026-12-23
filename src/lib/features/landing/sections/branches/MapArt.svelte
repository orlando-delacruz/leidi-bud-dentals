<script lang="ts">
  import { areas, labels } from './branches-map.ts';
  import styles from './BranchMap.module.css';
</script>

<svg class={styles.map} aria-hidden="true" width="800" height="620" viewBox="0 0 800 620">
  <g stroke="#ddcfae" stroke-width="1.500" stroke-linejoin="round">
    {#each areas as area (area.d)}
      <path d={area.d} fill={area.home ? '#efdca9' : '#f8f2de'} />
    {/each}
  </g>
  <g font-family="Figtree, sans-serif" font-size="14" text-anchor="middle" fill="#75664a">
    {#each labels as label (label.name)}
      <text x={label.x} y={label.y}>{label.name}</text>
    {/each}
    <g font-style="italic" fill="#5a4f3d"><text x="765" y="330">Tayabas Bay</text></g>
  </g>
</svg>
