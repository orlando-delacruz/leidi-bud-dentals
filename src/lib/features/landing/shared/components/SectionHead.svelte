<script lang="ts">
  import styles from './SectionHead.module.css';
  import { reveal } from '../lib/reveal.ts';

  interface Props {
    eyebrow: string;
    title: string;
    description: string;
    id?: string;
    center?: boolean;
  }

  let { eyebrow, title, description, id, center = false }: Props = $props();
</script>

<div class="{styles.head} {center ? styles.center : ''}" {@attach reveal}>
  <p class={styles.eyebrow}>{eyebrow}</p>
  <h2 {id} class={styles.title}>{title}</h2>
  <p class={styles.description}>{description}</p>
</div>
