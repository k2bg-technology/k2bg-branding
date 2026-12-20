import { afterEach, describe, expect, it, vi } from 'vitest';
import ja from '../i18n/locales/ja/translation.json';
import { generateMetadata } from './layout';
import { BLOG_SITE_NAME } from './siteMetadata';

const { defaultOgImageUrl } = vi.hoisted(() => ({
  defaultOgImageUrl: 'https://example.com/og.png',
}));

vi.mock('../infrastructure/di', () => ({
  getDefaultOgImageUrl: () => defaultOgImageUrl,
}));

describe('root layout metadata', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('uses the site name as the default title and as the title template', async () => {
    const expectedTitle = {
      default: BLOG_SITE_NAME,
      template: `%s | ${BLOG_SITE_NAME}`,
    };

    const result = (await generateMetadata()).title;

    expect(result).toEqual(expectedTitle);
  });

  it('describes the site with the shared site description', async () => {
    const expectedDescription = ja.site.description;

    const result = (await generateMetadata()).description;

    expect(result).toBe(expectedDescription);
  });

  it('uses BLOG_SITE_BASE_URL as the public metadata base URL', async () => {
    vi.stubEnv('BLOG_SITE_BASE_URL', 'https://blog.example.test/');
    vi.resetModules();

    const { generateMetadata: generateConfiguredMetadata } = await import(
      './layout'
    );
    const configuredMetadata = await generateConfiguredMetadata();

    expect(String(configuredMetadata.metadataBase)).toBe(
      'https://blog.example.test/'
    );
  });

  it('shares the site name, description and default image over Open Graph', async () => {
    const expectedOpenGraph = {
      title: BLOG_SITE_NAME,
      description: ja.site.description,
      siteName: BLOG_SITE_NAME,
      type: 'website',
      locale: 'ja_JP',
      images: [{ url: defaultOgImageUrl, width: 1200, height: 630 }],
    };

    const result = (await generateMetadata()).openGraph;

    expect(result).toMatchObject(expectedOpenGraph);
  });

  it('shares the site name, description and default image over Twitter cards', async () => {
    const expectedTwitter = {
      card: 'summary_large_image',
      title: BLOG_SITE_NAME,
      description: ja.site.description,
      images: [defaultOgImageUrl],
    };

    const result = (await generateMetadata()).twitter;

    expect(result).toMatchObject(expectedTwitter);
  });

  it('points browsers at the favicon', async () => {
    const expectedIcons = { icon: '/favicon.ico' };

    const result = (await generateMetadata()).icons;

    expect(result).toEqual(expectedIcons);
  });

  it('advertises the RSS feed as an alternate representation', async () => {
    const expectedAlternates = {
      types: { 'application/rss+xml': '/feed.xml' },
    };

    const result = (await generateMetadata()).alternates;

    expect(result).toMatchObject(expectedAlternates);
  });
});
