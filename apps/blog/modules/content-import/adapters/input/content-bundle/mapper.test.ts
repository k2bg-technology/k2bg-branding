import {
  type LocalizedPost,
  type Post,
  validateContentBundle,
} from 'content-schema';
import { assert, describe, expect, it } from 'vitest';
import { bundleAffiliateItems } from '../../../../affiliate/adapters/shared/testing/bundleFixtures';
import { bundleMediaItems } from '../../../../media/adapters/shared/testing/bundleFixtures';
import { mapContentBundle } from './mapper';

describe('mapContentBundle', () => {
  it('selects published hero images, effective image media sources, and image affiliates', () => {
    const sut = mapContentBundle;
    const post = {
      id: '550e8400-e29b-41d4-a716-446655440001',
      title: 'Sample article',
      type: 'ARTICLE',
      status: 'PUBLISHED',
      slug: 'article',
      excerpt: '',
      category: 'ENGINEERING',
      tags: [],
      releaseDate: '2024-01-01',
      revisionDate: '2024-01-01',
      heroImage: 'https://example.com/hero.png',
      content: 'Sample content',
      createdAt: '2024-01-01T00:00:00Z',
      updatedAt: '2024-01-01T00:00:00Z',
    } satisfies Post;
    const validation = validateContentBundle({
      formatVersion: 1,
      locale: 'ja',
      posts: [
        post,
        {
          ...post,
          id: '550e8400-e29b-41d4-a716-446655440002',
          status: 'DRAFT',
          slug: 'draft',
        },
      ],
      pages: [
        {
          ...post,
          id: '550e8400-e29b-41d4-a716-446655440003',
          type: 'PAGE',
          slug: 'page',
          heroImage: undefined,
        },
      ],
      authors: {},
      media: [
        {
          ...bundleMediaItems[0],
          sourceUrl: 'https://example.com/unused.png',
        },
        bundleMediaItems[1],
        {
          ...bundleMediaItems[0],
          id: '550e8400-e29b-41d4-a716-446655440103',
          sourceFile: undefined,
          sourceUrl: 'https://example.com/media-by-url.png',
        },
      ],
      affiliates: bundleAffiliateItems,
    });
    assert(validation.success);

    const result = sut(validation.bundle);

    assert(result.success);
    expect(result.images).toEqual([
      {
        id: '550e8400-e29b-41d4-a716-446655440001',
        sourceUrl: 'https://example.com/hero.png',
        item: 'posts/550e8400-e29b-41d4-a716-446655440001',
        field: 'heroImage',
      },
      {
        id: '550e8400-e29b-41d4-a716-446655440003',
        sourceUrl: null,
        item: 'pages/550e8400-e29b-41d4-a716-446655440003',
        field: 'heroImage',
      },
      {
        id: '550e8400-e29b-41d4-a716-446655440101',
        sourceUrl: 'https://example.com/image.png',
        item: 'media/550e8400-e29b-41d4-a716-446655440101',
        field: 'sourceFile',
      },
      {
        id: '550e8400-e29b-41d4-a716-446655440103',
        sourceUrl: 'https://example.com/media-by-url.png',
        item: 'media/550e8400-e29b-41d4-a716-446655440103',
        field: 'sourceUrl',
      },
      {
        id: '550e8400-e29b-41d4-a716-446655440202',
        sourceUrl: 'https://example.com/banner.png',
        item: 'affiliates/550e8400-e29b-41d4-a716-446655440202',
        field: 'image.src',
      },
      {
        id: '550e8400-e29b-41d4-a716-446655440203',
        sourceUrl: 'https://example.com/product.png',
        item: 'affiliates/550e8400-e29b-41d4-a716-446655440203',
        field: 'image.src',
      },
    ]);
  });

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

  it('emits one hero image entry, keyed by the ja item, for a post published in ja and en', () => {
    const sut = mapContentBundle;
    const post = {
      id: '550e8400-e29b-41d4-a716-446655440000',
      locale: 'ja',
      title: 'Sample article',
      type: 'ARTICLE',
      status: 'PUBLISHED',
      slug: 'article',
      excerpt: '',
      category: 'ENGINEERING',
      tags: [],
      releaseDate: '2024-01-01',
      revisionDate: '2024-01-01',
      heroImage: 'https://example.com/hero.png',
      content: 'Sample content',
      createdAt: '2024-01-01T00:00:00Z',
      updatedAt: '2024-01-01T00:00:00Z',
    } satisfies LocalizedPost;
    const validation = validateContentBundle({
      formatVersion: 2,
      posts: [post, { ...post, locale: 'en', title: 'English article' }],
      pages: [],
      authors: {},
      media: [],
      affiliates: [],
    });
    assert(validation.success);

    const result = sut(validation.bundle);

    assert(result.success);
    expect(result.images).toEqual([
      {
        id: '550e8400-e29b-41d4-a716-446655440000',
        sourceUrl: 'https://example.com/hero.png',
        item: 'posts/550e8400-e29b-41d4-a716-446655440000@ja',
        field: 'heroImage',
      },
    ]);
  });

  it.each([
    {
      formatVersion: 1,
      bundle: {
        formatVersion: 1,
        locale: 'ja',
        posts: [],
        pages: [],
        authors: {},
        media: [],
        affiliates: [],
      },
      locales: ['ja'],
    },
    {
      formatVersion: 2,
      bundle: {
        formatVersion: 2,
        posts: [],
        pages: [],
        authors: {},
        media: [],
        affiliates: [],
      },
      locales: ['ja', 'en'],
    },
  ])(
    'replaces $locales for a format version $formatVersion bundle',
    ({ bundle, locales }) => {
      const sut = mapContentBundle;
      const validation = validateContentBundle(bundle);
      assert(validation.success);

      const result = sut(validation.bundle);

      assert(result.success);
      expect(result.content.locales).toEqual(locales);
    }
  );
});
