import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createPostOutput } from '../../../../../modules/post/use-cases/shared/testing/factories';

import { BLOG_SITE_NAME } from '../../../../siteMetadata';

import Page, { generateMetadata, generateStaticParams } from './page';

const { defaultOgImageUrl, mockExecute, mockFetchAllSlugs } = vi.hoisted(
  () => ({
    defaultOgImageUrl: 'https://example.com/og.png',
    mockExecute: vi.fn(),
    mockFetchAllSlugs: vi.fn(),
  })
);

vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND');
  },
}));

vi.mock('../../../../../infrastructure/di', () => ({
  createFetchPostUseCase: () => ({ execute: mockExecute }),
  createFetchAllSlugsUseCase: () => ({ execute: mockFetchAllSlugs }),
  getDefaultOgImageUrl: () => defaultOgImageUrl,
}));

const postOwnOgImageUrl = 'https://example.com/post-og.png';

describe('post page metadata', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('titles the document after the post', async () => {
    const post = createPostOutput();
    mockExecute.mockResolvedValue({ post });
    const params = Promise.resolve({
      locale: 'ja',
      id: post.id,
      slug: post.slug,
    });
    const expectedTitle = post.title;

    const result = await generateMetadata({
      params,
      searchParams: Promise.resolve({}),
    });

    expect(result.title).toBe(expectedTitle);
  });

  it('attributes the shared post to the site over Open Graph', async () => {
    const post = createPostOutput();
    mockExecute.mockResolvedValue({ post });
    const params = Promise.resolve({
      locale: 'ja',
      id: post.id,
      slug: post.slug,
    });
    const expectedOpenGraph = {
      title: post.title,
      siteName: BLOG_SITE_NAME,
    };

    const result = await generateMetadata({
      params,
      searchParams: Promise.resolve({}),
    });

    expect(result.openGraph).toMatchObject(expectedOpenGraph);
  });

  it('declares the slug URL of the post as its canonical URL', async () => {
    const post = createPostOutput();
    mockExecute.mockResolvedValue({ post });
    const params = Promise.resolve({
      locale: 'ja',
      id: post.id,
      slug: post.slug,
    });
    const expectedCanonical = `/blog/${post.slug}`;

    const result = await generateMetadata({
      params,
      searchParams: Promise.resolve({}),
    });

    expect(result.alternates?.canonical).toBe(expectedCanonical);
  });

  it.each([
    {
      scenario: 'falls back to the default image when the post has none',
      ogImageUrl: null,
      expectedImageUrl: defaultOgImageUrl,
    },
    {
      scenario: 'shares the own image of the post when it has one',
      ogImageUrl: postOwnOgImageUrl,
      expectedImageUrl: postOwnOgImageUrl,
    },
  ])('$scenario', async ({ ogImageUrl, expectedImageUrl }) => {
    const post = createPostOutput({ ogImageUrl });
    mockExecute.mockResolvedValue({ post });
    const params = Promise.resolve({
      locale: 'ja',
      id: post.id,
      slug: post.slug,
    });
    const expectedImages = [{ url: expectedImageUrl }];

    const result = await generateMetadata({
      params,
      searchParams: Promise.resolve({}),
    });

    expect(result.openGraph).toMatchObject({ images: expectedImages });
    expect(result.twitter).toMatchObject({ images: [expectedImageUrl] });
  });
});

describe('post page of an unpublished locale', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  function createEnglishProps() {
    return {
      params: Promise.resolve({ locale: 'en', id: 'post-id', slug: 'a-post' }),
      searchParams: Promise.resolve({}),
    };
  }

  it('has no metadata and reads no post for it', async () => {
    const result = generateMetadata(createEnglishProps());

    await expect(result).rejects.toThrow('NEXT_NOT_FOUND');
    expect(mockExecute).not.toHaveBeenCalled();
  });

  it('is rejected before accessing data', async () => {
    const result = Page(createEnglishProps());

    await expect(result).rejects.toThrow('NEXT_NOT_FOUND');
    expect(mockExecute).not.toHaveBeenCalled();
  });
});

describe('prerendered posts', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetchAllSlugs.mockImplementation(async ({ locale }) => ({
      slugs:
        locale === 'ja'
          ? [{ id: 'id-1', slug: 'first-post', revisionDate: '2024-01-15' }]
          : [],
    }));
  });

  it('lists the posts of a published locale', async () => {
    const result = await generateStaticParams({ params: { locale: 'ja' } });

    expect(result).toEqual([{ id: 'id-1', slug: 'first-post' }]);
  });

  it('lists nothing and reads no data for an unpublished locale', async () => {
    const result = await generateStaticParams({ params: { locale: 'en' } });

    expect(result).toEqual([]);
    expect(mockFetchAllSlugs).not.toHaveBeenCalled();
  });
});
