<script lang="ts">
  import Icon from '../../shared/components/Icon.svelte';
  import { useContact } from '#lib/features/clinic/contact.ts';
  import styles from './SocialLinks.module.css';

  const contact = useContact();
  const social = [
    { icon: 'fb', label: 'Facebook', href: contact.facebookUrl },
    { icon: 'ig', label: 'Instagram', href: contact.instagramUrl },
    { icon: 'msg', label: 'Messenger', href: contact.messengerUrl }
  ].filter((item) => item.href) as { icon: 'fb' | 'ig' | 'msg'; label: string; href: string }[];
</script>

<div class={styles.social}>
  {#each social as item (item.icon)}
    <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- external profile -->
    <a data-lift href={item.href} aria-label={item.label}>
      <Icon name={item.icon} stroke={1.8} />
    </a>
  {/each}
</div>
