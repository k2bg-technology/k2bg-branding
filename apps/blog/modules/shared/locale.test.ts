import { describe, expect, it } from 'vitest';
import { isLocale } from './locale';

describe('isLocale', () => {
  it('returns true for a supported locale', () => {
    const result = isLocale('en');

    expect(result).toBe(true);
  });

  it('returns false for an unsupported value', () => {
    const result = isLocale('fr');

    expect(result).toBe(false);
  });
});
