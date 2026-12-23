<script lang="ts">
  import SectionHead from '../../shared/components/SectionHead.svelte';
  import { useCopy } from '../../shared/lib/copy.ts';
  import landing from '../../shared/styles/landing.module.css';
  import { copy } from './services.copy.ts';
  import styles from './Services.module.css';
  import ToothChart from './ToothChart.svelte';
  import TreatmentList from './TreatmentList.svelte';
  import { defaultTreatment } from './treatments.ts';

  const c = useCopy(copy);

  let selected = $state<number>(defaultTreatment);
</script>

<section id="services" data-sec class="{landing.section} {styles.services}">
  <div class={landing.wrap}>
    <div class={styles.head}>
      <SectionHead eyebrow={$c.eyebrow} title={$c.title} description={$c.description} />
    </div>
    <div class={styles.grid}>
      <ToothChart {selected} />
      <TreatmentList bind:selected />
    </div>
  </div>
</section>
