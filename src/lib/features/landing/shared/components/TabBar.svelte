<script lang="ts">
  import { resolve } from '$app/paths';
  import { useContact } from '#lib/features/clinic/contact.ts';
  import { pageSections } from '../lib/clinic.ts';
  import { useCopy } from '../lib/copy.ts';
  import Icon from './Icon.svelte';
  import { copy } from './TabBar.copy.ts';
  import styles from './TabBar.module.css';

  const c = useCopy(copy);
  const contact = useContact();

  // The section crossing the middle of the screen is the current one.
  let at = $state('');

  $effect(() => {
    const watcher = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) at = entry.target.id;
          else if (at === entry.target.id) at = '';
        }
      },
      { rootMargin: '-50% 0px -50% 0px' }
    );
    for (const id of pageSections) {
      const section = document.getElementById(id);
      if (section) watcher.observe(section);
    }
    return () => watcher.disconnect();
  });
</script>

<nav class={styles.bar} aria-label={$c.label}>
  <a href="#services" aria-current={at === 'services' ? 'true' : undefined}>
    <Icon name="tooth" />{$c.services}
  </a>
  <a href="#branches" aria-current={at === 'branches' ? 'true' : undefined}>
    <Icon name="pin" />{$c.branches}
  </a>
  <a class={styles.book} href={resolve('/(public)/book')}>
    <span><Icon name="cal" size={26} /></span>{$c.book}
  </a>
  <a href="#patients" aria-current={at === 'patients' ? 'true' : undefined}>
    <svg
      aria-hidden="true"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.8"
      stroke-linejoin="round"
    >
      <path d="M12 3l2.7 5.8 6.3.7-4.7 4.3 1.3 6.2-5.6-3.1L6.4 20l1.3-6.2L3 9.5l6.3-.7z" />
    </svg>{$c.reviews}
  </a>
  <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- external URL -->
  <a href={contact.messengerUrl} rel="external"><Icon name="msg" />{$c.message}</a>
</nav>
