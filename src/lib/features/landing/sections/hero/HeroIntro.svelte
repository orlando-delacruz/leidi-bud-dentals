<script lang="ts">
  import { resolve } from '$app/paths';
  import Button from '../../shared/components/Button.svelte';
  import { useContact } from '#lib/features/clinic/contact.ts';
  import { useCopy } from '../../shared/lib/copy.ts';
  import { copy } from './Hero.copy.ts';
  import styles from './HeroIntro.module.css';

  const c = useCopy(copy);
  const contact = useContact();
</script>

<div class={styles.left}>
  <p class={styles.lead}>{$c.description}</p>
  <div class={styles.actions}>
    <Button size="lg" icon="cal" href={resolve('/(public)/book')} data-testid="booking-start">
      {$c.book}
    </Button>
    <Button size="lg" variant="outline" icon="msg" href={contact.messengerUrl}>
      {$c.message}
    </Button>
  </div>
</div>
