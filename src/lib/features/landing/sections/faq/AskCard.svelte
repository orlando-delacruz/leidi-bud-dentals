<script lang="ts">
  import dentist from '../../assets/ask-dentist.webp';
  import Button from '../../shared/components/Button.svelte';
  import Icon from '../../shared/components/Icon.svelte';
  import { useContact } from '#lib/features/clinic/contact.ts';
  import styles from './AskCard.module.css';

  let { title, text, button }: { title: string; text: string; button: string } = $props();
  const contact = useContact();
</script>

<div class={styles.ask}>
  <img class={styles.badge} src={dentist} alt="" width="360" height="440" loading="lazy" />
  <h3 class={styles.askTitle}>{title}</h3>
  <p class={styles.askText}>{text}</p>
  <Button href={contact.messengerUrl} class={styles.askButton}>
    <Icon name="msg" />{button}
  </Button>
</div>
