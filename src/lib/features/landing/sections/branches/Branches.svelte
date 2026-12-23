<script lang="ts">
  import type { PublicBranch } from '#lib/server/public-clinic.ts';
  import SectionHead from '../../shared/components/SectionHead.svelte';
  import { useCopy } from '../../shared/lib/copy.ts';
  import landing from '../../shared/styles/landing.module.css';
  import BranchList from './BranchList.svelte';
  import BranchMap from './BranchMap.svelte';
  import { copy } from './branches.copy.ts';
  import styles from './Branches.module.css';
  import { createBranchMap } from './branches.svelte.ts';

  let { branches }: { branches: PublicBranch[] } = $props();

  const c = useCopy(copy);
  const map = createBranchMap();
</script>

<section id="branches" data-sec class="{landing.section} {styles.branches}">
  <div class={landing.wrap}>
    <SectionHead eyebrow={$c.eyebrow} title={$c.title} description={$c.description} />
    <div class={styles.stage}>
      <div class={styles.book3}>
        <BranchList {branches} {map} />
        <BranchMap {map} />
      </div>
    </div>
  </div>
</section>
