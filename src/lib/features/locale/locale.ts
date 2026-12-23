import { derived, writable, type Readable, type Writable } from 'svelte/store';
import { en, type Dictionary } from './en.ts';
import { tl } from './tl.ts';

export type Locale = 'en' | 'tl';

export const LOCALE_COOKIE = 'locale';
export const LOCALE_CONTEXT = Symbol('locale');

const dictionaries: Record<Locale, Dictionary> = { en, tl };

export interface LocaleContext {
  locale: Writable<Locale>;
  t: Readable<Dictionary>;
  setLocale: (next: Locale) => void;
}

export function createLocale(initial: Locale): LocaleContext {
  const locale = writable(initial);
  const t = derived(locale, ($locale) => dictionaries[$locale]);

  function setLocale(next: Locale): void {
    locale.set(next);

    if (typeof document !== 'undefined') {
      document.documentElement.lang = next;
      const secure = window.location.protocol === 'https:' ? '; secure' : '';
      document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax${secure}`;
    }
  }

  return { locale, t, setLocale };
}
