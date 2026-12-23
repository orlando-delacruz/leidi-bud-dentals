<script lang="ts">
  import type { PageProps } from './$types';
  import LegalPage from '#lib/features/legal/LegalPage.svelte';
  import { terms } from '#lib/features/legal/legal.copy.ts';

  let { data }: PageProps = $props();
</script>

<LegalPage copy={terms} branches={data.branches} />
