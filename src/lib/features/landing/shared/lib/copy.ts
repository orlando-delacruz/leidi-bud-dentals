import { getContext } from 'svelte';
import { derived, type Readable } from 'svelte/store';
import { LOCALE_CONTEXT, type Locale, type LocaleContext } from '#lib/features/locale/locale.ts';

/** The section's text in the visitor's language. Call during component setup. */
export function useCopy<T>(copy: Record<Locale, T>): Readable<T> {
  const { locale } = getContext<LocaleContext>(LOCALE_CONTEXT);
  return derived(locale, ($locale) => copy[$locale]);
}
