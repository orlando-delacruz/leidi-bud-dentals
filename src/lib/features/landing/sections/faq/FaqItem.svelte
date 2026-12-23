<script lang="ts">
  import Icon from '../../shared/components/Icon.svelte';
  import styles from './FaqItem.module.css';
  import { smoothDetails } from '#lib/components/accordion.ts';

  let { question, answer, open }: { question: string; answer: string; open: boolean } = $props();
</script>

<details class={styles.item} name="faq" {open} {@attach smoothDetails}>
  <summary class={styles.question}>{question}<Icon name="plus" stroke={2.2} /></summary>
  <p class={styles.answer}>{answer}</p>
</details>
