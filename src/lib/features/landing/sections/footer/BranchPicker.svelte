<script lang="ts">
  import { getContext } from 'svelte';
  import { resolve } from '$app/paths';
  import { LOCALE_CONTEXT, type LocaleContext } from '#lib/features/locale/locale.ts';
  import type { PublicBranch } from '#lib/server/public-clinic.ts';
  import Button from '../../shared/components/Button.svelte';
  import Icon from '../../shared/components/Icon.svelte';
  import { useCopy } from '../../shared/lib/copy.ts';
  import styles from './BranchPicker.module.css';
  import { copy } from './LandingFooter.copy.ts';

  let { branches }: { branches: PublicBranch[] } = $props();

  const { t } = getContext<LocaleContext>(LOCALE_CONTEXT);
  const c = useCopy(copy);
</script>

<form class={styles.picker} method="get" action={resolve('/(public)/book')}>
  <Icon name="pin" />
  {#if branches.length}
    <select name="branch" aria-label={$c.branchLabel}>
      <option value="">{$c.branchLabel}</option>
      {#each branches as branch (branch.id)}
        <option value={branch.id}>{branch.name}</option>
      {/each}
    </select>
  {:else}
    <p class={styles.empty}>{$t.home.noBranches}</p>
  {/if}
  <Button class={styles.submit} type="submit" icon="clock">{$c.seeTimes}</Button>
</form>
