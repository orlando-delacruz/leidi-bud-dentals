<script lang="ts">
  import SectionHead from '../../shared/components/SectionHead.svelte';
  import { useCopy } from '../../shared/lib/copy.ts';
  import landing from '../../shared/styles/landing.module.css';
  import StepList from './StepList.svelte';
  import TownScene from './TownScene.svelte';
  import { copy } from './HowItWorks.copy.ts';
  import styles from './HowItWorks.module.css';

  const c = useCopy(copy);
</script>

<section id="how" class="{landing.section} {styles.section}" data-sec="keep">
  <div class={landing.wrap}>
    <SectionHead eyebrow={$c.eyebrow} title={$c.title} description={$c.description} />
    <StepList steps={$c.steps} />
  </div>
  <div class="{landing.wrap} {styles.visit}">
    <h3 class={styles.visitTitle}>{$c.visitTitle}</h3>
    <p class={styles.visitText}>{$c.visitText}</p>
  </div>
  <TownScene label={$c.town} />
</section>
