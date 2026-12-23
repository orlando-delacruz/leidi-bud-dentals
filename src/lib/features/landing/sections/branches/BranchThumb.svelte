<script lang="ts">
  import styles from './BranchThumb.module.css';

  let { wall, front }: { wall: string; front: string } = $props();
</script>

<svg
  class={styles.thumb}
  aria-hidden="true"
  width="84"
  height="64"
  viewBox="500 190 212 146"
  preserveAspectRatio="xMidYMax slice"
  fill={wall}
>
  <rect x="500" y="190" width="212" height="146" />
  <g fill="#ffffff" stroke="#886217" stroke-width="5" stroke-linejoin="round">
    <rect x="516" y="222" width="178" height="120" fill={front} />
    <rect x="506" y="206" width="198" height="18" />
    <rect x="534" y="256" width="40" height="90" />
    <rect x="592" y="256" width="84" height="50" />
    <path d="M584 242h100l8 18H576z" />
  </g>
</svg>
