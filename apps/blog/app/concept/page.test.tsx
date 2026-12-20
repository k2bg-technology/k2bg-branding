import { describe, expect, it, vi } from 'vitest';

import { BLOG_SITE_NAME } from '../siteMetadata';

import { generateMetadata } from './page';

const { defaultOgImageUrl } = vi.hoisted(() => ({
  defaultOgImageUrl: 'https://example.com/og.png',
}));

vi.mock('../../infrastructure/di', () => ({
  getDefaultOgImageUrl: () => defaultOgImageUrl,
  createFetchPostUseCase: vi.fn(),
}));

const expectedTitle = 'コンセプトページ';
const expectedDescription = `${BLOG_SITE_NAME} のコンセプトを紹介します。`;

describe('concept page metadata', () => {
  it('titles the page after the concept it presents', async () => {
    const result = (await generateMetadata()).title;

    expect(result).toBe(expectedTitle);
  });

  it('describes the page as an introduction to the site concept', async () => {
    const result = (await generateMetadata()).description;

    expect(result).toBe(expectedDescription);
  });

  it('attributes the shared page to the site over Open Graph', async () => {
    const expectedOpenGraph = {
      siteName: BLOG_SITE_NAME,
      description: expectedDescription,
    };

    const result = (await generateMetadata()).openGraph;

    expect(result).toMatchObject(expectedOpenGraph);
  });

  it('reuses the page description on Twitter cards', async () => {
    const result = (await generateMetadata()).twitter?.description;

    expect(result).toBe(expectedDescription);
  });

  it('declares the concept page as its own canonical URL', async () => {
    const expectedCanonical = '/concept';

    const result = (await generateMetadata()).alternates?.canonical;

    expect(result).toBe(expectedCanonical);
  });
});
