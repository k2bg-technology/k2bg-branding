import { describe, expect, it, vi } from 'vitest';

import { getLocale } from './requestLocale';
import type { Locale } from './settings';
import { getTranslations, getTranslationsForLocale } from './translations';

vi.mock('./requestLocale', () => ({ getLocale: vi.fn() }));

const PLACEHOLDER_PATTERN = /\{(\w+)\}/g;

function collectMessages(
  value: unknown,
  keyPath = ''
): { keyPath: string; message: string }[] {
  if (typeof value === 'string') {
    return [{ keyPath, message: value }];
  }

  return Object.entries(value as Record<string, unknown>).flatMap(
    ([key, nested]) =>
      collectMessages(nested, keyPath ? `${keyPath}.${key}` : key)
  );
}

function collectPlaceholdersByKeyPath(locale: Locale) {
  return Object.fromEntries(
    collectMessages(getTranslationsForLocale(locale)).map(
      ({ keyPath, message }) => [
        keyPath,
        Array.from(
          message.matchAll(PLACEHOLDER_PATTERN),
          (match) => match[1]
        ).sort(),
      ]
    )
  );
}

describe('getTranslationsForLocale', () => {
  it.each<{ locale: Locale; expected: string }>([
    { locale: 'ja', expected: 'ページの先頭へ戻る' },
    { locale: 'en', expected: 'Back to top' },
  ])('returns the $locale translations', ({ locale, expected }) => {
    const sut = getTranslationsForLocale(locale);

    expect(sut.scrollToTop.label).toBe(expected);
  });

  it.each<Locale>(['ja', 'en'])(
    'contains no empty message in the %s translations',
    (locale) => {
      const sut = getTranslationsForLocale(locale);

      const emptyKeyPaths = collectMessages(sut)
        .filter(({ message }) => message.trim() === '')
        .map(({ keyPath }) => keyPath);

      expect(emptyKeyPaths).toEqual([]);
    }
  );

  it('uses the same placeholder names for each message in both locales', () => {
    const japanesePlaceholders = collectPlaceholdersByKeyPath('ja');

    const englishPlaceholders = collectPlaceholdersByKeyPath('en');

    expect(englishPlaceholders).toEqual(japanesePlaceholders);
  });
});

describe('getTranslations', () => {
  it('returns the translations for the request locale', async () => {
    vi.mocked(getLocale).mockResolvedValue('en');

    const sut = await getTranslations();

    expect(sut.scrollToTop.label).toBe('Back to top');
  });
});
