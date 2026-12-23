<script lang="ts">
  import { getContext } from 'svelte';
  import { slideOptions } from '#lib/components/accordion.ts';
  import { slide } from 'svelte/transition';
  import { LOCALE_CONTEXT, type Locale, type LocaleContext } from './locale.ts';
  import styles from './LocaleMenu.module.css';

  const { locale, t, setLocale } = getContext<LocaleContext>(LOCALE_CONTEXT);
  const options: Array<[Locale, 'english' | 'tagalog']> = [
    ['en', 'english'],
    ['tl', 'tagalog']
  ];

  let open = $state(false);
  let root: HTMLDivElement;
  let trigger: HTMLButtonElement;

  function close(): void {
    open = false;
    trigger.focus();
  }

  function choose(code: Locale): void {
    setLocale(code);
    close();
  }

  function onOutside(event: Event): void {
    if (open && !root.contains(event.target as Node)) open = false;
  }

  function onKeydown(event: KeyboardEvent): void {
    if (open && event.key === 'Escape') close();
  }
</script>

<svelte:window onpointerdown={onOutside} onfocusin={onOutside} onkeydown={onKeydown} />

<div class={styles.menu} bind:this={root}>
  <button
    bind:this={trigger}
    type="button"
    class={styles.trigger}
    data-testid="locale-menu"
    data-lift
    aria-expanded={open}
    aria-label="{$t.locale.label}: {$locale === 'en' ? $t.locale.english : $t.locale.tagalog}"
    onclick={() => (open = !open)}
  >
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18" />
    </svg>
    {$locale.toUpperCase()}
    <svg class={styles.chevron} aria-hidden="true" width="16" height="16" viewBox="0 0 24 24">
      <path d="M6 9l6 6 6-6" />
    </svg>
  </button>
  {#if open}
    <div
      class={styles.options}
      role="group"
      aria-label={$t.locale.label}
      transition:slide={slideOptions()}
    >
      {#each options as [code, name] (code)}
        <button
          type="button"
          class={styles.option}
          data-testid="locale-{code}"
          lang={code}
          aria-pressed={$locale === code}
          onclick={() => choose(code)}
        >
          {$t.locale[name]}
        </button>
      {/each}
    </div>
  {/if}
</div>
