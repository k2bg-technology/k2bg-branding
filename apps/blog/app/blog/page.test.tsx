import { describe, expect, it, vi } from 'vitest';

import ja from '../../i18n/locales/ja/translation.json';
import { BLOG_SITE_NAME } from '../siteMetadata';

import { generateMetadata } from './page';

const { defaultOgImageUrl } = vi.hoisted(() => ({
  defaultOgImageUrl: 'https://example.com/og.png',
}));

vi.mock('../../infrastructure/di', () => ({
  getDefaultOgImageUrl: () => defaultOgImageUrl,
  createFetchPostSummariesUseCase: vi.fn(),
}));

describe('blog home metadata', () => {
  it('keeps the root title template off the home page title', async () => {
    const expectedTitle = { absolute: BLOG_SITE_NAME };

    const result = (await generateMetadata()).title;

    expect(result).toEqual(expectedTitle);
  });

  it('describes the home page with the shared site description', async () => {
    const expectedDescription = ja.site.description;

    const result = (await generateMetadata()).description;

    expect(result).toBe(expectedDescription);
  });

  it('shares the site name and description over Open Graph', async () => {
    const expectedOpenGraph = {
      title: BLOG_SITE_NAME,
      description: ja.site.description,
      siteName: BLOG_SITE_NAME,
    };

    const result = (await generateMetadata()).openGraph;

    expect(result).toMatchObject(expectedOpenGraph);
  });

  it('shares the site name and description over Twitter cards', async () => {
    const expectedTwitter = {
      title: BLOG_SITE_NAME,
      description: ja.site.description,
    };

    const result = (await generateMetadata()).twitter;

    expect(result).toMatchObject(expectedTwitter);
  });

  it('declares the blog index as its own canonical URL', async () => {
    const expectedCanonical = '/blog';

    const result = (await generateMetadata()).alternates?.canonical;

    expect(result).toBe(expectedCanonical);
  });
});
