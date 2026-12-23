<script lang="ts">
  import { getContext } from 'svelte';
  import { resolve } from '$app/paths';
  import Button from '../../shared/components/Button.svelte';
  import Icon from '../../shared/components/Icon.svelte';
  import { directionsHref, telHref, useContact } from '#lib/features/clinic/contact.ts';
  import { formatHours } from '#lib/features/clinic/format.ts';
  import { LOCALE_CONTEXT, type LocaleContext } from '#lib/features/locale/locale.ts';
  import type { PublicBranch } from '#lib/server/public-clinic.ts';
  import { useCopy } from '../../shared/lib/copy.ts';
  import styles from './BranchDetails.module.css';
  import { copy } from './branches.copy.ts';

  let { branch }: { branch: PublicBranch } = $props();

  const c = useCopy(copy);
  const contact = useContact();
  const { locale } = getContext<LocaleContext>(LOCALE_CONTEXT);
</script>

<div class={styles.details}>
  <div class={styles.fact}>
    <span class={styles.factIcon}><Icon name="pin" size={22} /></span>
    <span>{$c.mapCode} {branch.mapCode}</span>
  </div>
  <div class={styles.fact}>
    <span class={styles.factIcon}><Icon name="clock" size={22} /></span>
    <span>
      {#each formatHours(branch.hours, $locale) as line (line)}
        <span style="display: block">{line}</span>
      {:else}
        {$c.noHours}
      {/each}
    </span>
  </div>
  <div class={styles.fact}>
    <span class={styles.factIcon}><Icon name="phone" size={22} /></span>
    <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- tel: link -->
    <span><a class={styles.link} href={telHref(contact.phone)}>{contact.phone}</a></span>
  </div>
  <div class={styles.actions}>
    <Button
      class={styles.book}
      href="{resolve('/(public)/book')}?branch={encodeURIComponent(branch.id)}"
      icon="cal"
    >
      {$c.bookHere}
    </Button>
    <Button
      variant="outline"
      class={styles.directions}
      href={directionsHref(branch.mapCode, branch.name)}
      rel="external"
      icon="route"
    >
      {$c.directions}
    </Button>
  </div>
</div>
