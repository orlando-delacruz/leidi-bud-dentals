<script lang="ts">
  import { resolve } from '$app/paths';
  import { useContact } from '#lib/features/clinic/contact.ts';
  import crown from '#lib/features/landing/assets/crown.webp';
  import logo from '#lib/features/landing/assets/logo.webp';
  import Icon from '#lib/features/landing/shared/components/Icon.svelte';
  import LocaleMenu from '#lib/features/locale/LocaleMenu.svelte';
  import type { BookingCopy } from './booking.copy.ts';
  import styles from './BookingSteps.module.css';

  type Props = {
    c: BookingCopy;
    /** 0 to 3 are the questions, 4 is the final check. */
    step: number;
    /** The furthest step the answers so far allow. */
    reach: number;
    sent: boolean;
    onstep: (step: number) => void;
    onback: () => void;
  };

  let { c, step, reach, sent, onstep, onback }: Props = $props();
  const contact = useContact();
  const percent = $derived(step >= 4 ? 100 : (step + 0.5) * 25);
</script>

<header class={styles.header}>
  <div class={styles.bar}>
    {#if step > 0 && !sent}
      <button type="button" class={styles.icon} aria-label={c.back} onclick={onback}>
        <Icon name="left" size={24} stroke={2} />
      </button>
    {:else}
      <span class={styles.icon}><img class={styles.logo} src={logo} alt="" /></span>
    {/if}
    <a class={styles.name} href={resolve('/(public)')}>Leidi Bud Dentals</a>
    {#if contact.messengerUrl}
      <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- external chat -->
      <a class={styles.icon} href={contact.messengerUrl} rel="external" aria-label={c.message}>
        <Icon name="msg" size={24} stroke={1.8} />
      </a>
    {/if}
    <LocaleMenu />
  </div>
  {#if !sent}
    <nav class={styles.steps} aria-label={c.stepsLabel}>
      <div class={styles.track} aria-hidden="true">
        <div class={styles.wire} style:width="{percent}%"></div>
        <img class={styles.crown} src={crown} alt="" style:left="min({percent}%, 100% - 24px)" />
      </div>
      {#each c.stepNames as name, index (index)}
        <button
          type="button"
          class={styles.tab}
          disabled={index > reach}
          aria-current={index === step ? 'step' : undefined}
          onclick={() => onstep(index)}
        >
          {name}
        </button>
      {/each}
    </nav>
  {/if}
</header>
