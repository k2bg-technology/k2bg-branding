import { describe, expect, it } from 'vitest';

import { localizedPath } from './localizedPath';
import type { Locale } from './settings';

describe('localizedPath', () => {
  it.each<{ locale: Locale; path: string; expected: string }>([
    { locale: 'ja', path: '/category/DESIGN', expected: '/category/DESIGN' },
    { locale: 'en', path: '/category/DESIGN', expected: '/en/category/DESIGN' },
    { locale: 'en', path: '/', expected: '/en' },
  ])('returns $expected for $path in $locale', ({ locale, path, expected }) => {
    const result = localizedPath(locale, path);

    expect(result).toBe(expected);
  });
});
