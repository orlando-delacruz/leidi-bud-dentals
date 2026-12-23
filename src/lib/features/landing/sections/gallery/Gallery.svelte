<script lang="ts">
  import SectionHead from '../../shared/components/SectionHead.svelte';
  import { useCopy } from '../../shared/lib/copy.ts';
  import landing from '../../shared/styles/landing.module.css';
  import GalleryCard from './GalleryCard.svelte';
  import { cards, place, startCard } from './gallery.ts';
  import { copy } from './Gallery.copy.ts';
  import styles from './Gallery.module.css';
  import { reveal } from '../../shared/lib/reveal.ts';

  const c = useCopy(copy);
  let front = $state<number>(startCard);
</script>

<section id="gallery" class="{landing.section} {styles.section}" data-sec="">
  <div class={landing.wrap}>
    <SectionHead eyebrow={$c.eyebrow} title={$c.title} description={$c.description} center />
    <div class={styles.fan} role="group" aria-label={$c.group} {@attach reveal}>
      {#each cards as card, index (card.key)}
        <GalleryCard
          src={card.src}
          tone={card.tone}
          seat={place(index, front)}
          label={$c.photos[card.key]}
          caption={card.captioned ? $c.captions[card.captioned] : ''}
          onpick={() => (front = index)}
        />
      {/each}
    </div>
  </div>
</section>
