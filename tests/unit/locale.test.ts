import { get } from 'svelte/store';
import { describe, expect, it } from 'vitest';
import { en } from '#lib/features/locale/en.ts';
import { tl } from '#lib/features/locale/tl.ts';
import { createLocale } from '#lib/features/locale/locale.ts';

function keyPaths(value: Record<string, unknown>, prefix = ''): string[] {
  return Object.entries(value)
    .flatMap(([key, child]) => {
      const path = prefix ? `${prefix}.${key}` : key;

      if (child && typeof child === 'object') {
        return keyPaths(child as Record<string, unknown>, path);
      }

      return [path];
    })
    .sort();
}

describe('public locale dictionaries', () => {
  it('keep the same key coverage', () => {
    expect(keyPaths(tl)).toEqual(keyPaths(en));
  });

  it('render the requested language', () => {
    const i18n = createLocale('en');

    expect(get(i18n.t).home.title).toBe(en.home.title);

    i18n.setLocale('tl');

    expect(get(i18n.t).home.title).toBe(tl.home.title);
  });

  it('keep separate locale contexts isolated', () => {
    const first = createLocale('en');
    const second = createLocale('en');

    first.setLocale('tl');

    expect(get(first.t)).toBe(tl);
    expect(get(second.t)).toBe(en);
  });
});
