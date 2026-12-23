<script lang="ts">
  import type { PublicBranch } from '#lib/server/public-clinic.ts';
  import { useContact } from '#lib/features/clinic/contact.ts';
  import { useCopy } from '../../shared/lib/copy.ts';
  import BranchItem from './BranchItem.svelte';
  import styles from './BranchList.module.css';
  import { copy } from './branches.copy.ts';
  import { findBranch, spots } from './branches.data.ts';
  import type { createBranchMap } from './branches.svelte.ts';

  let { branches, map }: { branches: PublicBranch[]; map: ReturnType<typeof createBranchMap> } =
    $props();

  const c = useCopy(copy);
  const contact = useContact();
</script>

<div class={styles.list}>
  {#each spots as spot, index (spot.name)}
    {@const branch = findBranch(branches, spot.name)}
    {#if branch}
      <BranchItem
        {spot}
        {branch}
        selected={map.branch === index}
        onselect={() => map.show(index)}
      />
    {/if}
  {/each}
  <p class={styles.note}>
    {$c.unsure}
    <a class={styles.link} href={contact.messengerUrl} rel="external">
      {$c.message}
    </a>
  </p>
</div>
