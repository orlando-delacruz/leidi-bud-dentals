<script lang="ts">
  import StepArt from './StepArt.svelte';
  import styles from './Step.module.css';
  import { reveal } from '../../shared/lib/reveal.ts';

  type Props = { index: number; title: string; text: string; lit: boolean };

  let { index, title, text, lit }: Props = $props();
</script>

<li
  class="{styles.row} {index % 2 ? styles.even : ''}"
  data-even={index % 2 ? '' : undefined}
  data-lit={lit ? '' : undefined}
  {@attach reveal}
>
  <div class={styles.text}>
    <span class={styles.number} aria-hidden="true">{index + 1}</span>
    <h3 class={styles.title}>{title}</h3>
    <p class={styles.body}>{text}</p>
  </div>
  <StepArt {index} />
</li>
