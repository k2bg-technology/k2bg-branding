import { describe, expect, it, vi } from 'vitest';

import ja from '../../../i18n/locales/ja/translation.json';
import { BLOG_SITE_NAME } from '../../siteMetadata';

import Page, { generateMetadata } from './page';

const { createUseCase, defaultOgImageUrl } = vi.hoisted(() => ({
  createUseCase: vi.fn(),
  defaultOgImageUrl: 'https://example.com/og.png',
}));

vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND');
  },
}));

vi.mock('../../../infrastructure/di', () => ({
  getDefaultOgImageUrl: () => defaultOgImageUrl,
  createFetchPostSummariesUseCase: createUseCase,
}));

function createProps(locale = 'ja') {
  return {
    params: Promise.resolve({ locale }),
    searchParams: Promise.resolve({}),
  };
}

describe('blog home metadata', () => {
  it('keeps the root title template off the home page title', async () => {
    const expectedTitle = { absolute: BLOG_SITE_NAME };

    const result = (await generateMetadata(createProps())).title;

    expect(result).toEqual(expectedTitle);
  });

  it('describes the home page with the shared site description', async () => {
    const expectedDescription = ja.site.description;

    const result = (await generateMetadata(createProps())).description;

    expect(result).toBe(expectedDescription);
  });

  it('shares the site name and description over Open Graph', async () => {
    const expectedOpenGraph = {
      title: BLOG_SITE_NAME,
      description: ja.site.description,
      siteName: BLOG_SITE_NAME,
    };

    const result = (await generateMetadata(createProps())).openGraph;

    expect(result).toMatchObject(expectedOpenGraph);
  });

  it('shares the site name and description over Twitter cards', async () => {
    const expectedTwitter = {
      title: BLOG_SITE_NAME,
      description: ja.site.description,
    };

    const result = (await generateMetadata(createProps())).twitter;

    expect(result).toMatchObject(expectedTwitter);
  });

  it('declares the blog index as its own canonical URL', async () => {
    const expectedCanonical = '/blog';

    const result = (await generateMetadata(createProps())).alternates
      ?.canonical;

    expect(result).toBe(expectedCanonical);
  });
});

describe('blog page of an unpublished locale', () => {
  it('has no metadata', async () => {
    const result = generateMetadata(createProps('en'));

    await expect(result).rejects.toThrow('NEXT_NOT_FOUND');
  });

  it('is rejected before accessing data', async () => {
    const result = Page(createProps('en'));

    await expect(result).rejects.toThrow('NEXT_NOT_FOUND');
    expect(createUseCase).not.toHaveBeenCalled();
  });
});
