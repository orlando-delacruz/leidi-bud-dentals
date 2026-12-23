<script lang="ts">
  import GalleryCaption from './GalleryCaption.svelte';
  import type { cards } from './gallery.ts';
  import styles from './GalleryCard.module.css';

  type Props = {
    src: string;
    tone: (typeof cards)[number]['tone'];
    seat: number;
    label: string;
    caption: string;
    onpick: () => void;
  };

  let { src, tone, seat, label, caption, onpick }: Props = $props();
</script>

<button
  type="button"
  class="{styles.card} {tone ? styles[tone] : ''}"
  data-d={seat}
  aria-label={label}
  aria-pressed={seat === 0}
  onclick={onpick}
>
  <img {src} alt="" />
  {#if caption}
    <GalleryCaption text={caption} />
  {/if}
</button>
