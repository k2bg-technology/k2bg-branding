import { afterEach, describe, expect, it, vi } from 'vitest';
import ja from '../i18n/locales/ja/translation.json';
import { createRootMetadata } from './rootMetadata';
import { BLOG_SITE_NAME } from './siteMetadata';

const { defaultOgImageUrl } = vi.hoisted(() => ({
  defaultOgImageUrl: 'https://example.com/og.png',
}));

vi.mock('../infrastructure/di', () => ({
  getDefaultOgImageUrl: () => defaultOgImageUrl,
}));

describe('createRootMetadata', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('uses the site name as the default title and as the title template', () => {
    const expectedTitle = {
      default: BLOG_SITE_NAME,
      template: `%s | ${BLOG_SITE_NAME}`,
    };

    const result = createRootMetadata('ja').title;

    expect(result).toEqual(expectedTitle);
  });

  it('describes the site with the shared site description', () => {
    const expectedDescription = ja.site.description;

    const result = createRootMetadata('ja').description;

    expect(result).toBe(expectedDescription);
  });

  it('uses BLOG_SITE_BASE_URL as the public metadata base URL', async () => {
    vi.stubEnv('BLOG_SITE_BASE_URL', 'https://blog.example.test/');
    vi.resetModules();

    const { createRootMetadata: createConfiguredMetadata } = await import(
      './rootMetadata'
    );
    const configuredMetadata = createConfiguredMetadata('ja');

    expect(String(configuredMetadata.metadataBase)).toBe(
      'https://blog.example.test/'
    );
  });

  it('shares the site name, description and default image over Open Graph', () => {
    const expectedOpenGraph = {
      title: BLOG_SITE_NAME,
      description: ja.site.description,
      siteName: BLOG_SITE_NAME,
      type: 'website',
      locale: 'ja_JP',
      images: [{ url: defaultOgImageUrl, width: 1200, height: 630 }],
    };

    const result = createRootMetadata('ja').openGraph;

    expect(result).toMatchObject(expectedOpenGraph);
  });

  it('shares the site name, description and default image over Twitter cards', () => {
    const expectedTwitter = {
      card: 'summary_large_image',
      title: BLOG_SITE_NAME,
      description: ja.site.description,
      images: [defaultOgImageUrl],
    };

    const result = createRootMetadata('ja').twitter;

    expect(result).toMatchObject(expectedTwitter);
  });

  it('points browsers at the favicon', () => {
    const expectedIcons = { icon: '/favicon.ico' };

    const result = createRootMetadata('ja').icons;

    expect(result).toEqual(expectedIcons);
  });

  it('advertises the RSS feed as an alternate representation', () => {
    const expectedAlternates = {
      types: { 'application/rss+xml': '/feed.xml' },
    };

    const result = createRootMetadata('ja').alternates;

    expect(result).toMatchObject(expectedAlternates);
  });
});
