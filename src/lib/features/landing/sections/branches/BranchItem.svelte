<script lang="ts">
  import { getContext } from 'svelte';
  import { LOCALE_CONTEXT, type LocaleContext } from '#lib/features/locale/locale.ts';
  import type { PublicBranch } from '#lib/server/public-clinic.ts';
  import BranchCard from './BranchCard.svelte';
  import BranchDetails from './BranchDetails.svelte';
  import styles from './BranchItem.module.css';
  import type { Spot } from './branches.data.ts';
  import BranchThumb from './BranchThumb.svelte';
  import { slide } from 'svelte/transition';
  import { MediaQuery } from 'svelte/reactivity';
  import { slideOptions } from '#lib/components/accordion.ts';

  type Props = {
    spot: Spot;
    branch: PublicBranch;
    selected: boolean;
    onselect: () => void;
  };

  let { spot, branch, selected, onselect }: Props = $props();
  const phone = new MediaQuery('max-width: 899.98px');

  const { locale } = getContext<LocaleContext>(LOCALE_CONTEXT);
</script>

<div class="{styles.row} {selected ? styles.selected : ''}">
  <button type="button" class={styles.pick} aria-expanded={selected} onclick={onselect}>
    <span class={styles.label}>
      <span class={styles.name}>{spot.name}</span>
      <span class={styles.address}>{$locale === 'tl' ? branch.addressTl : branch.addressEn}</span>
    </span>
    <BranchThumb wall={spot.wall} front={spot.front} />
  </button>
  {#if selected}
    <div class={styles.body} transition:slide={phone.current ? { duration: 0 } : slideOptions()}>
      <BranchDetails {branch} />
      <BranchCard {branch} />
    </div>
  {/if}
</div>
