<script lang="ts">
  import type { Spot } from './branches.data.ts';
  import styles from './MapPin.module.css';

  type Props = {
    spot: Spot;
    label: string;
    selected: boolean;
    scale: string;
    onselect: () => void;
  };

  let { spot, label, selected, scale, onselect }: Props = $props();
</script>

<div class="{styles.mpin} {styles[spot.id]} {selected ? styles.on : ''}" style:transform={scale}>
  <button
    type="button"
    class={styles.pin}
    aria-label={label}
    aria-pressed={selected}
    onclick={onselect}
  >
    <span class={styles.target}><span class={styles.dot}></span></span>
    <span class={styles.tag}>{spot.name}</span>
  </button>
</div>
