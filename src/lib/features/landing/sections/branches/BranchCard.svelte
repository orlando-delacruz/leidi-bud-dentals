<script lang="ts">
  import { getContext } from 'svelte';
  import { resolve } from '$app/paths';
  import Button from '../../shared/components/Button.svelte';
  import Icon from '../../shared/components/Icon.svelte';
  import { directionsHref, telHref, useContact } from '#lib/features/clinic/contact.ts';
  import { groupHours } from '#lib/features/clinic/format.ts';
  import { LOCALE_CONTEXT, type LocaleContext } from '#lib/features/locale/locale.ts';
  import type { PublicBranch } from '#lib/server/public-clinic.ts';
  import { useCopy } from '../../shared/lib/copy.ts';
  import styles from './BranchCard.module.css';
  import { copy } from './branches.copy.ts';

  let { branch }: { branch: PublicBranch } = $props();

  const c = useCopy(copy);
  const contact = useContact();
  const { locale } = getContext<LocaleContext>(LOCALE_CONTEXT);

  // The street reads first, the town below it.
  const address = $derived.by(() => {
    const [street, ...town] = ($locale === 'tl' ? branch.addressTl : branch.addressEn).split(', ');
    return { street, town: town.join(', ') };
  });
</script>

<div class={styles.card}>
  <div class={styles.row}>
    <Icon name="pin" size={22} />
    <div>
      <strong>{address.street}</strong>
      {#if address.town}<span>{address.town}</span>{/if}
    </div>
    <!-- eslint-disable svelte/no-navigation-without-resolve -- map and tel: links -->
    <a
      href={directionsHref(branch.mapCode, branch.name)}
      rel="external"
      aria-label={$c.directions}
      data-lift
    >
      <Icon name="route" size={22} />
    </a>
  </div>
  <div class={styles.row}>
    <Icon name="clock" size={22} />
    <div>
      {#each groupHours(branch.hours, $locale) as group (group.time)}
        <strong>{group.days}</strong>
        <span>{group.time}</span>
      {:else}
        <strong>{$c.noHours}</strong>
      {/each}
    </div>
  </div>
  <div class={styles.row}>
    <Icon name="mobile" size={22} />
    <div><strong>{contact.phone}</strong></div>
    <a href={telHref(contact.phone)} aria-label="{$c.call} {contact.phone}" data-lift>
      <Icon name="phone" size={22} />
    </a>
    <!-- eslint-enable svelte/no-navigation-without-resolve -->
  </div>
  <Button
    size="lg"
    icon="cal"
    class={styles.book}
    href="{resolve('/(public)/book')}?branch={encodeURIComponent(branch.id)}"
  >
    {$c.bookHere}
  </Button>
</div>
