import { describe, expect, it } from 'vitest';

import SearchLayout from './layout';

describe('SearchLayout', () => {
  it('answers an unpublished locale with not found before streaming starts', async () => {
    const result = SearchLayout({
      children: null,
      params: Promise.resolve({ locale: 'en' }),
    });

    await expect(result).rejects.toMatchObject({
      digest: 'NEXT_HTTP_ERROR_FALLBACK;404',
    });
  });
});
