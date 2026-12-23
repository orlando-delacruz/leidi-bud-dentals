<script lang="ts">
  import { useCopy } from '../../shared/lib/copy.ts';
  import styles from './BranchMap.module.css';
  import { copy } from './branches.copy.ts';
  import { spots } from './branches.data.ts';
  import type { createBranchMap } from './branches.svelte.ts';
  import MapArt from './MapArt.svelte';
  import MapPin from './MapPin.svelte';
  import ZoomControls from './ZoomControls.svelte';
  import { reveal } from '../../shared/lib/reveal.ts';

  let { map }: { map: ReturnType<typeof createBranchMap> } = $props();

  const c = useCopy(copy);
</script>

<div class={styles.bmap} role="group" aria-label={$c.map} {@attach reveal}>
  <div class={styles.mlayer} style:transform={map.mapMove}>
    <MapArt />
    {#each spots as spot, index (spot.name)}
      <MapPin
        {spot}
        label={$c.show[index]!}
        selected={map.branch === index}
        scale={map.pinScale}
        onselect={() => map.show(index)}
      />
    {/each}
  </div>
  <ZoomControls onzoomin={map.zoomIn} onzoomout={map.zoomOut} />
  <div class={styles.attribution}>{$c.attribution}</div>
  <div class={styles.crease} aria-hidden="true"></div>
</div>
