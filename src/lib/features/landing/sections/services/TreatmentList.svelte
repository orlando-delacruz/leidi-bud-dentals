<script lang="ts">
  import { resolve } from '$app/paths';
  import Button from '../../shared/components/Button.svelte';
  import Icon from '../../shared/components/Icon.svelte';
  import { useCopy } from '../../shared/lib/copy.ts';
  import { copy } from './services.copy.ts';
  import styles from './TreatmentList.module.css';
  import { areas } from './treatments.ts';
  import { reveal } from '../../shared/lib/reveal.ts';
  import { slide } from 'svelte/transition';
  import { MediaQuery } from 'svelte/reactivity';
  import { slideOptions } from '#lib/components/accordion.ts';

  let { selected = $bindable() }: { selected: number } = $props();

  const c = useCopy(copy);
  const phone = new MediaQuery('max-width: 899.98px');
</script>

<div class={styles.list} {@attach reveal}>
  <div class={styles.srows}>
    {#each $c.treatments as treatment, index (index)}
      <div class={styles.row}>
        <button
          type="button"
          class={styles.pick}
          aria-expanded={selected === index}
          onclick={() => (selected = index)}
        >
          <Icon name={areas[index]!.icon} size={30} />
          <span class={styles.title}>{treatment.title}</span>
          <span class={styles.short}>{treatment.short}</span>
        </button>
        {#if selected === index}
          <!-- No slide on phones: the old and new cards would stack while it runs. -->
          <p
            class={styles.text}
            transition:slide={phone.current ? { duration: 0 } : slideOptions()}
          >
            <strong class={styles.cardTitle}>{treatment.title}</strong>
            {treatment.text}
          </p>
        {/if}
      </div>
    {/each}
  </div>
  <Button class={styles.book} href={resolve('/(public)/book')} icon="cal">{$c.book}</Button>
</div>
