<script lang="ts">
  import { getContext } from 'svelte';
  import { groupHours } from '#lib/features/clinic/format.ts';
  import { findBranch, spots } from '#lib/features/landing/sections/branches/branches.data.ts';
  import BranchThumb from '#lib/features/landing/sections/branches/BranchThumb.svelte';
  import Icon from '#lib/features/landing/shared/components/Icon.svelte';
  import { LOCALE_CONTEXT, type LocaleContext } from '#lib/features/locale/locale.ts';
  import type { PublicBranch } from '#lib/server/public-clinic.ts';
  import styles from './Choice.module.css';

  type Props = {
    branches: PublicBranch[];
    selected: string;
    onpick: (id: string) => void;
  };

  let { branches, selected, onpick }: Props = $props();

  const { locale } = getContext<LocaleContext>(LOCALE_CONTEXT);

  // The same storefront drawing each branch has on the landing page.
  const art = (branch: PublicBranch) =>
    spots.find((spot) => findBranch([branch], spot.name)) ?? spots[0];
</script>

<div class={styles.cards}>
  {#each branches as branch (branch.id)}
    {@const hours = groupHours(branch.hours, $locale, 'short')}
    <label class="{styles.card} {styles.branch} {styles.lift}">
      <input
        class={styles.hidden}
        type="radio"
        name="branchChoice"
        value={branch.id}
        aria-labelledby="branch-{branch.id}"
        aria-describedby="branch-info-{branch.id}"
        checked={selected === branch.id}
        onchange={() => onpick(branch.id)}
        onclick={() => selected === branch.id && onpick(branch.id)}
      />
      <span class={styles.branchTop}>
        <span class={styles.cardIcon}><Icon name="pin" size={24} stroke={1.8} /></span>
        <span class={styles.branchHead}>
          <span class={styles.cardTitle} id="branch-{branch.id}">{branch.name}</span>
          {#if hours.length === 1}
            <span class={styles.branchDays}><Icon name="cal" size={16} />{hours[0]!.days}</span>
          {/if}
        </span>
        <span class={styles.branchShop}>
          <BranchThumb wall="transparent" front={art(branch).front} />
        </span>
      </span>
      <span class={styles.branchInfo} id="branch-info-{branch.id}">
        <span>
          <Icon name="pin" size={18} />{$locale === 'tl' ? branch.addressTl : branch.addressEn}
        </span>
        {#each hours as group (group.time)}
          <span>
            <Icon name="clock" size={18} />{hours.length === 1 ? '' : `${group.days}, `}{group.time}
          </span>
        {/each}
      </span>
      <span class={styles.cardGo}><Icon name="right" size={24} stroke={2} /></span>
    </label>
  {/each}
</div>
