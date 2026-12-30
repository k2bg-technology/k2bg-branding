import { describe, expect, it } from 'vitest';

import CategoryLayout from './layout';

describe('CategoryLayout', () => {
  it('answers an unpublished locale with not found before streaming starts', async () => {
    const result = CategoryLayout({
      children: null,
      params: Promise.resolve({ locale: 'en', category: 'DESIGN' }),
    });

    await expect(result).rejects.toMatchObject({
      digest: 'NEXT_HTTP_ERROR_FALLBACK;404',
    });
  });
});
