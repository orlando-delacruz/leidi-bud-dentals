<script lang="ts">
  import { setContext, untrack } from 'svelte';
  import type { LayoutProps } from './$types';
  import { resolve } from '$app/paths';
  import { setContact } from '#lib/features/clinic/contact.ts';
  import { page } from '$app/state';
  import { createLocale, LOCALE_CONTEXT, type LocaleContext } from '#lib/features/locale/locale.ts';
  import styles from '#lib/features/locale/PublicLayout.module.css';
  import LanguagePrompt from '#lib/features/locale/LanguagePrompt.svelte';
  import LocaleMenu from '#lib/features/locale/LocaleMenu.svelte';
  import { smoothDetails } from '#lib/components/accordion.ts';

  let { data, children }: LayoutProps = $props();

  const { locale, t, setLocale } = createLocale(untrack(() => data.locale));
  setContext<LocaleContext>(LOCALE_CONTEXT, { locale, t, setLocale });
  setContact(untrack(() => data.contact));

  // Every page but the offline one brings its own header and footer.
  const ownChrome = $derived(page.route.id !== '/(public)/offline');

  $effect(() => {
    document.documentElement.lang = $locale;
  });
</script>

<a class={styles.skip} href="#main-content">{$t.a11y.skipToContent}</a>

<LanguagePrompt />

{#if ownChrome}
  {@render children()}
{:else}
  <div class={styles.shell}>
    <header class={styles.header}>
      <a class={styles.brand} href={resolve('/(public)')}>Leidi Bud Dentals</a>

      <LocaleMenu />
    </header>

    <main id="main-content" class={styles.main}>
      {@render children()}
    </main>

    <footer class={styles.footer}>
      <details class={styles.install} {@attach smoothDetails}>
        <summary>{$t.install.title}</summary>
        <p>{$t.install.ios}</p>
        <p>{$t.install.android}</p>
        <p>{$t.install.note}</p>
      </details>
      <span>Leidi Bud Dentals</span>
      <span>{$t.footer.note}</span>
    </footer>
  </div>
{/if}
