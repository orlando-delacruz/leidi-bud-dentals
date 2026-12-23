<script lang="ts">
  import SectionHead from '../../shared/components/SectionHead.svelte';
  import { useCopy } from '../../shared/lib/copy.ts';
  import landing from '../../shared/styles/landing.module.css';
  import AskCard from './AskCard.svelte';
  import FaqItem from './FaqItem.svelte';
  import { copy } from './Faq.copy.ts';
  import styles from './Faq.module.css';
  import { reveal } from '../../shared/lib/reveal.ts';

  const c = useCopy(copy);
</script>

<section id="questions" class="{landing.section} {styles.section}" data-sec="">
  <div class="{landing.wrap} {styles.layout}">
    <div class={styles.intro} {@attach reveal}>
      <SectionHead eyebrow={$c.eyebrow} title={$c.title} description={$c.description} />
      <AskCard title={$c.askTitle} text={$c.askText} button={$c.askButton} />
    </div>
    <div class={styles.faqs} {@attach reveal}>
      <!-- UNCONFIRMED: clinic must verify consent/accuracy before deploy -->
      {#each $c.questions as item, index (index)}
        <FaqItem question={item.q} answer={item.a} open={index === 0} />
      {/each}
    </div>
  </div>
</section>
