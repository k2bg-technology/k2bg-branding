import type {
  LocalizedPost as BundlePost,
  ContentBundle,
} from 'content-schema';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_VALUES } from '../../shared/constants';
import { contentBundleToPosts } from './mapper';

function createItem(overrides: Partial<BundlePost> = {}): BundlePost {
  return {
    id: '550e8400-e29b-41d4-a716-446655440000',
    locale: 'ja',
    title: 'File post',
    type: 'ARTICLE',
    status: 'PUBLISHED',
    slug: 'file-post',
    excerpt: '',
    category: 'ENGINEERING',
    tags: [],
    releaseDate: '2024-01-01',
    revisionDate: '2024-01-01',
    content: 'Published content',
    createdAt: '2024-01-01T00:00:00Z',
    updatedAt: '2024-01-01T00:00:00Z',
    ...overrides,
  };
}
function createBundle(overrides: Partial<ContentBundle> = {}): ContentBundle {
  return {
    formatVersion: 1,
    posts: [],
    pages: [],
    authors: {},
    media: [],
    affiliates: [],
    ...overrides,
  };
}

describe('contentBundleToPosts', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2025-01-01T00:00:00Z'));
  });
  afterEach(() => vi.useRealTimers());

  it.each(['IDEA', 'DRAFT', 'PREVIEW', 'ARCHIVED'] as const)(
    'excludes %s items and their authors',
    (status) => {
      const bundle = createBundle({
        posts: [createItem({ status, author: 'writer' })],
        authors: {
          writer: {
            id: '660e8400-e29b-41d4-a716-446655440000',
            name: 'Writer',
          },
        },
      });
      const sut = contentBundleToPosts;

      expect(sut(bundle)).toEqual({ success: true, posts: [], authors: [] });
    }
  );

  it('maps pages and resolves author keys while supplying the anonymous author for authorless posts', () => {
    const bundle = createBundle({
      posts: [createItem()],
      pages: [
        createItem({
          id: '550e8400-e29b-41d4-a716-446655440001',
          type: 'PAGE',
          author: 'writer',
        }),
      ],
      authors: {
        writer: { id: '660e8400-e29b-41d4-a716-446655440000', name: 'Writer' },
      },
    });
    const sut = contentBundleToPosts;

    const result = sut(bundle);

    expect(result.success).toBe(true);
    if (!result.success) throw new Error('Expected mapped posts');
    expect(
      result.posts.map((post) => ({
        type: post.type,
        author: post.authorId.getValue(),
      }))
    ).toEqual([
      { type: 'ARTICLE', author: '00000000-0000-4000-a000-000000000000' },
      { type: 'PAGE', author: '660e8400-e29b-41d4-a716-446655440000' },
    ]);
    expect(result.authors).toEqual([
      {
        id: '660e8400-e29b-41d4-a716-446655440000',
        name: 'Writer',
        avatarUrl: null,
      },
    ]);
  });

  it('keeps a supplied hero image and supplies the placeholder when it is omitted', () => {
    const heroImage = 'https://example.com/hero.png';
    const bundle = createBundle({
      posts: [
        createItem({ heroImage }),
        createItem({ id: '550e8400-e29b-41d4-a716-446655440001' }),
      ],
    });
    const sut = contentBundleToPosts;

    const result = sut(bundle);

    expect(result.success).toBe(true);
    if (!result.success) throw new Error('Expected mapped posts');
    expect(result.posts.map((post) => post.imageUrl.getValue())).toEqual([
      heroImage,
      DEFAULT_VALUES.PLACEHOLDER_IMAGE_URL,
    ]);
  });

  it('collects domain violations for the whole bundle', () => {
    const bundle = createBundle({
      posts: [createItem({ content: ' ' })],
      pages: [
        createItem({
          type: 'PAGE',
          releaseDate: '2026-01-01',
          revisionDate: '2026-01-01',
        }),
      ],
    });
    const sut = contentBundleToPosts;

    const result = sut(bundle);

    expect(result).toMatchObject({
      success: false,
      issues: [
        {
          item: 'posts/550e8400-e29b-41d4-a716-446655440000',
          field: '',
          message: expect.any(String),
        },
        {
          item: 'pages/550e8400-e29b-41d4-a716-446655440000',
          field: '',
          message: expect.any(String),
        },
      ],
    });
  });

  it('maps each item under its own locale', () => {
    const bundle = createBundle({
      formatVersion: 2,
      posts: [
        createItem(),
        createItem({
          locale: 'en',
          title: 'English post',
          slug: 'english-post',
        }),
      ],
    });
    const sut = contentBundleToPosts;

    const result = sut(bundle);

    expect(result.success).toBe(true);
    if (!result.success) throw new Error('Expected mapped posts');
    expect(
      result.posts.map((post) => ({
        locale: post.locale,
        title: post.title.getValue(),
      }))
    ).toEqual([
      { locale: 'ja', title: 'File post' },
      { locale: 'en', title: 'English post' },
    ]);
  });

  it('names a format version 2 item by its id and locale in a domain violation', () => {
    const bundle = createBundle({
      formatVersion: 2,
      posts: [createItem(), createItem({ locale: 'en', content: ' ' })],
    });
    const sut = contentBundleToPosts;

    const result = sut(bundle);

    expect(result).toEqual({
      success: false,
      issues: [
        {
          item: 'posts/550e8400-e29b-41d4-a716-446655440000@en',
          field: '',
          message: expect.any(String),
        },
      ],
    });
  });
});
