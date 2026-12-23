<script lang="ts">
  import { getContext, onMount } from 'svelte';
  import { LOCALE_CONTEXT, LOCALE_COOKIE, type Locale, type LocaleContext } from './locale.ts';
  import styles from './LanguagePrompt.module.css';

  const { locale, setLocale } = getContext<LocaleContext>(LOCALE_CONTEXT);
  let dialog: HTMLDialogElement;

  // Ask once: only when no language has been saved on this device.
  onMount(() => {
    const saved = document.cookie
      .split('; ')
      .some((entry) => entry.startsWith(`${LOCALE_COOKIE}=`));
    if (saved) return;

    // On the homepage, wait for the opening animation to clear.
    const ask = () => dialog.showModal();
    const opening = document.documentElement.dataset.opening;
    if (!opening || opening === 'seen' || opening === 'done') return ask();

    document.addEventListener('opening-done', ask, { once: true });
    return () => document.removeEventListener('opening-done', ask);
  });

  function choose(code: Locale): void {
    setLocale(code);
    dialog.close();
  }
</script>

<!-- Escape keeps the language already showing, and saves it so the question is not repeated. -->
<dialog
  bind:this={dialog}
  class={styles.prompt}
  aria-labelledby="language-title"
  oncancel={() => setLocale($locale)}
>
  <h2 id="language-title" class={styles.title}>Choose your language</h2>
  <p class={styles.subtitle} lang="tl">Pumili ng wika</p>
  <div class={styles.options}>
    <button
      type="button"
      class={styles.option}
      data-testid="prompt-en"
      onclick={() => choose('en')}
    >
      English
    </button>
    <button
      type="button"
      class={styles.option}
      data-testid="prompt-tl"
      lang="tl"
      onclick={() => choose('tl')}
    >
      Tagalog
    </button>
  </div>
</dialog>
