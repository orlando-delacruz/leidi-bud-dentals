<script lang="ts">
  import Icon from '../../shared/components/Icon.svelte';
  import { useCopy } from '../../shared/lib/copy.ts';
  import { copy } from './branches.copy.ts';
  import styles from './ZoomControls.module.css';

  let { onzoomin, onzoomout }: { onzoomin: () => void; onzoomout: () => void } = $props();

  const c = useCopy(copy);
</script>

<div class={styles.zoom}>
  <button type="button" aria-label={$c.zoomIn} onclick={onzoomin}>
    <Icon name="plus" size={22} stroke={2} />
  </button>
  <button type="button" aria-label={$c.zoomOut} onclick={onzoomout}>
    <svg
      aria-hidden="true"
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
    >
      <path d="M5 12h14" />
    </svg>
  </button>
</div>
