<script lang="ts">
  import type { PageProps } from './$types';
  import LegalPage from '#lib/features/legal/LegalPage.svelte';
  import { privacy } from '#lib/features/legal/legal.copy.ts';

  let { data }: PageProps = $props();
</script>

<LegalPage copy={privacy} branches={data.branches} />
