<script lang="ts">
  import GalleryCaption from './GalleryCaption.svelte';
  import type { cards } from './gallery.ts';
  import styles from './GalleryCard.module.css';

  type Props = {
    src: string;
    tone: (typeof cards)[number]['tone'];
    whole: boolean;
    label: string;
    caption: string;
    /** Starting seat; the fan moves it from there. */
    style: string;
    onopen: () => void;
  };

  let { src, tone, whole, label, caption, style, onopen }: Props = $props();
</script>

<button
  type="button"
  class="{styles.card} {tone ? styles[tone] : ''} {whole ? styles.whole : ''}"
  data-card
  {style}
  aria-label={label}
  onclick={onopen}
>
  <img {src} alt="" draggable="false" />
  {#if caption}
    <GalleryCaption text={caption} />
  {/if}
</button>
