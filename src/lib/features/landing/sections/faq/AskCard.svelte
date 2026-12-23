<script lang="ts">
  import Button from '../../shared/components/Button.svelte';
  import Icon from '../../shared/components/Icon.svelte';
  import { useContact } from '#lib/features/clinic/contact.ts';
  import styles from './AskCard.module.css';

  let { title, text, button }: { title: string; text: string; button: string } = $props();
  const contact = useContact();
</script>

<div class={styles.ask}>
  <div class={styles.badge} aria-hidden="true">
    <svg
      width="56"
      height="56"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.5"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <path
        d="M4.500 3.500h15a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H12l-5 4v-4H4.500a2 2 0 0 1-2-2v-10a2 2 0 0 1 2-2z"
      />
      <path d="M9.700 8.500a2.300 2.300 0 1 1 3.500 2c-.8.500-1.200.9-1.200 1.700" />
      <path d="M12 14.600h.01" stroke-width="2.200" />
    </svg>
  </div>
  <h3 class={styles.askTitle}>{title}</h3>
  <p class={styles.askText}>{text}</p>
  <Button href={contact.messengerUrl} class={styles.askButton}>
    <Icon name="msg" />{button}
  </Button>
</div>
