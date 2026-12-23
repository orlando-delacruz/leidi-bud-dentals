<script lang="ts">
  import { MediaQuery } from 'svelte/reactivity';
  import SectionHead from '../../shared/components/SectionHead.svelte';
  import { useCopy } from '../../shared/lib/copy.ts';
  import { reveal } from '../../shared/lib/reveal.ts';
  import landing from '../../shared/styles/landing.module.css';
  import GalleryCard from './GalleryCard.svelte';
  import GalleryLightbox from './GalleryLightbox.svelte';
  import { cards } from './gallery.ts';
  import { copy } from './Gallery.copy.ts';
  import { place, seatStyle, startCard } from './fan.ts';
  import { spin } from './spin.ts';
  import styles from './Gallery.module.css';

  const c = useCopy(copy);
  const stillness = new MediaQuery('prefers-reduced-motion: reduce');

  let open = $state<number | null>(null);
  let stopped = $state(false);
  const turn = spin(() => stopped || open !== null);
</script>

<section id="gallery" class="{landing.section} {styles.section}" data-sec="">
  <div class={landing.wrap}>
    <SectionHead eyebrow={$c.eyebrow} title={$c.title} description={$c.description} center />

    <!-- Seen only by keyboard users, so moving photos can be stopped without a mouse. -->
    {#if !stillness.current}
      <button type="button" class={styles.pause} onclick={() => (stopped = !stopped)}>
        {stopped ? $c.play : $c.pause}
      </button>
    {/if}

    <div class={styles.fan} role="group" aria-label={$c.group} {@attach reveal} {@attach turn}>
      {#each cards as card, index (card.key)}
        <GalleryCard
          src={card.src}
          tone={card.tone}
          whole={'whole' in card}
          label={$c.photos[card.key]}
          caption={card.captioned ? $c.captions[card.captioned] : ''}
          style={seatStyle(place(index, startCard, cards.length))}
          onopen={() => (open = index)}
        />
      {/each}
    </div>
  </div>

  {#if open !== null}
    <GalleryLightbox
      card={cards[open]!}
      label={$c.photos[cards[open]!.key]}
      close={$c.close}
      previous={$c.previous}
      next={$c.next}
      onstep={(by) => (open = (open! + by + cards.length) % cards.length)}
      onclose={() => (open = null)}
    />
  {/if}
</section>
