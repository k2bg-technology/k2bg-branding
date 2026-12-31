import { describe, expect, it, vi } from 'vitest';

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
  createFetchPostUseCase: createUseCase,
}));

const expectedTitle = 'コンセプトページ';
const expectedDescription = `${BLOG_SITE_NAME} のコンセプトを紹介します。`;

function createProps(locale = 'ja') {
  return {
    params: Promise.resolve({ locale }),
    searchParams: Promise.resolve({}),
  };
}

describe('concept page metadata', () => {
  it('titles the page after the concept it presents', async () => {
    const result = (await generateMetadata(createProps())).title;

    expect(result).toBe(expectedTitle);
  });

  it('describes the page as an introduction to the site concept', async () => {
    const result = (await generateMetadata(createProps())).description;

    expect(result).toBe(expectedDescription);
  });

  it('attributes the shared page to the site over Open Graph', async () => {
    const expectedOpenGraph = {
      siteName: BLOG_SITE_NAME,
      description: expectedDescription,
    };

    const result = (await generateMetadata(createProps())).openGraph;

    expect(result).toMatchObject(expectedOpenGraph);
  });

  it('reuses the page description on Twitter cards', async () => {
    const result = (await generateMetadata(createProps())).twitter?.description;

    expect(result).toBe(expectedDescription);
  });

  it('declares the concept page as its own canonical URL', async () => {
    const expectedCanonical = '/concept';

    const result = (await generateMetadata(createProps())).alternates
      ?.canonical;

    expect(result).toBe(expectedCanonical);
  });
});

describe('concept page of an unpublished locale', () => {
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
