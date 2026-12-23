<script lang="ts">
  import { useCopy } from '../../shared/lib/copy.ts';
  import { copy } from './Hero.copy.ts';
  import styles from './HeroTitle.module.css';

  const c = useCopy(copy);
</script>

<h1 class={styles.title}>
  <span class={styles.w1}>{$c.title.first}</span>
  <span class={styles.w2}>{$c.title.second}</span>
  <span class={styles.w3}>{$c.title.script}</span>
</h1>
