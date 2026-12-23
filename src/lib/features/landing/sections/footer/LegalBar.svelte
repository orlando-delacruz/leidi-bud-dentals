<script lang="ts">
  import { resolve } from '$app/paths';
  import { useCopy } from '../../shared/lib/copy.ts';
  import { copy } from './LandingFooter.copy.ts';
  import styles from './LegalBar.module.css';

  const c = useCopy(copy);
</script>

<div class={styles.legal}>
  <span>{$c.rights}</span>
  <a href={resolve('/(public)/privacy')}>{$c.privacy}</a>
  <a href={resolve('/(public)/terms')}>{$c.terms}</a>
</div>
