import { locale } from 'next/root-params';
import { describe, expect, it, vi } from 'vitest';

// The extension keeps this import off the Vitest alias that replaces
// requestLocale with its stub.
import { getLocale } from './requestLocale.js';

vi.mock('next/root-params', () => ({ locale: vi.fn() }));

describe('getLocale', () => {
  it.each([
    { scenario: 'a known locale segment', segment: 'en', expected: 'en' },
    { scenario: 'a route without one', segment: undefined, expected: 'ja' },
    { scenario: 'an unknown segment', segment: 'EN', expected: 'ja' },
  ])('returns $expected for $scenario', async ({ segment, expected }) => {
    vi.mocked(locale).mockResolvedValue(segment);

    const result = await getLocale();

    expect(result).toBe(expected);
  });
});
