import { validateContentBundle } from 'content-schema';
import { assert, describe, expect, it } from 'vitest';
import { bundleAffiliateItems } from '../../../../affiliate/adapters/shared/testing/bundleFixtures';
import { bundleMediaItems } from '../../../../media/adapters/shared/testing/bundleFixtures';
import { mapContentBundle } from './mapper';

describe('mapContentBundle', () => {
  it('reports domain violations from posts, media and affiliates together', () => {
    const sut = mapContentBundle;
    const validation = validateContentBundle({
      formatVersion: 1,
      locale: 'ja',
      posts: [
        {
          id: '550e8400-e29b-41d4-a716-446655440000',
          title: ' ',
          type: 'ARTICLE',
          status: 'PUBLISHED',
          slug: 'sample-post',
          excerpt: '',
          category: 'ENGINEERING',
          tags: [],
          releaseDate: '2024-01-01',
          revisionDate: '2024-01-01',
          content: 'Sample content',
          createdAt: '2024-01-01T00:00:00Z',
          updatedAt: '2024-01-01T00:00:00Z',
        },
      ],
      pages: [],
      authors: {},
      media: [{ ...bundleMediaItems[0], name: ' ' }],
      affiliates: [{ ...bundleAffiliateItems[0], name: ' ' }],
    });
    assert(validation.success);

    const result = sut(validation.bundle);

    expect(result).toEqual({
      success: false,
      issues: [
        {
          item: 'posts/550e8400-e29b-41d4-a716-446655440000',
          field: '',
          message: 'Title cannot be empty',
        },
        {
          item: 'media/550e8400-e29b-41d4-a716-446655440101',
          field: '',
          message: 'MediaName cannot be empty',
        },
        {
          item: 'affiliates/550e8400-e29b-41d4-a716-446655440201',
          field: '',
          message: 'Name cannot be empty',
        },
      ],
    });
  });
});
