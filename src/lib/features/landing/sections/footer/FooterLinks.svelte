<script lang="ts">
  import { resolve } from '$app/paths';
  import { page } from '$app/state';
  import Icon from '../../shared/components/Icon.svelte';
  import { directionsHref, telHref, useContact } from '#lib/features/clinic/contact.ts';
  import type { PublicBranch } from '#lib/server/public-clinic.ts';
  import { pageSections } from '../../shared/lib/clinic.ts';
  import { useCopy } from '../../shared/lib/copy.ts';
  import FooterColumn from './FooterColumn.svelte';
  import { copy } from './LandingFooter.copy.ts';

  let { branches }: { branches: PublicBranch[] } = $props();

  const c = useCopy(copy);
  const contact = useContact();
  const home = $derived(page.route.id === '/(public)' ? '' : resolve('/(public)'));
</script>

<FooterColumn title={$c.clinic}>
  {#each pageSections as id (id)}
    <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved above -->
    <a href="{home}#{id}">{$c.nav[id]}</a>
  {/each}
</FooterColumn>
<FooterColumn title={$c.directions}>
  {#each branches as branch (branch.id)}
    <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- external map -->
    <a href={directionsHref(branch.mapCode, branch.name)}>{branch.name}</a>
  {/each}
</FooterColumn>
<FooterColumn title={$c.contact}>
  <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- phone link -->
  <a href={telHref(contact.phone)}><Icon name="phone" size={22} />{contact.phone}</a>
  <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- email link -->
  <a href="mailto:{contact.email}">
    <Icon name="mail" size={22} />{contact.email}
  </a>
</FooterColumn>
