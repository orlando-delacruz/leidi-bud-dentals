<script lang="ts">
  import Step from './Step.svelte';
  import { followSteps } from './progress.ts';
  import styles from './StepList.module.css';

  let { steps }: { steps: { title: string; text: string }[] } = $props();

  // All four are lit until the browser can measure, so the page is complete without script.
  let lit = $state(4);
  const follow = followSteps((count) => (lit = count));
</script>

<div class={styles.timeline} {@attach follow}>
  <div class={styles.line} aria-hidden="true">
    <div class={styles.fill} style:height="{lit * 25}%"></div>
    <span class="{styles.dot} {lit >= 4 ? styles.dotLit : ''}"></span>
  </div>
  <ol class={styles.list}>
    {#each steps as step, index (index)}
      <Step {index} title={step.title} text={step.text} lit={index < lit} />
    {/each}
  </ol>
</div>
