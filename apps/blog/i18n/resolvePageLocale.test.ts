import { describe, expect, it } from 'vitest';

import { resolvePageLocale } from './resolvePageLocale';

describe('resolvePageLocale', () => {
  it('returns a published locale', async () => {
    const result = await resolvePageLocale(Promise.resolve({ locale: 'ja' }));

    expect(result).toBe('ja');
  });

  it.each([
    { scenario: 'an unpublished locale', locale: 'en' },
    { scenario: 'an unknown locale', locale: 'fr' },
    { scenario: 'a locale in another letter case', locale: 'JA' },
  ])('answers $scenario with not found', async ({ locale }) => {
    const result = resolvePageLocale(Promise.resolve({ locale }));

    await expect(result).rejects.toMatchObject({
      digest: 'NEXT_HTTP_ERROR_FALLBACK;404',
    });
  });
});
