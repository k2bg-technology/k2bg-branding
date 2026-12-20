import { describe, expect, it, vi } from 'vitest';

import { BLOG_SITE_NAME } from '../siteMetadata';

import { generateMetadata } from './page';

const { defaultOgImageUrl } = vi.hoisted(() => ({
  defaultOgImageUrl: 'https://example.com/og.png',
}));

vi.mock('../../infrastructure/di', () => ({
  getDefaultOgImageUrl: () => defaultOgImageUrl,
}));

const expectedTitle = 'お問い合わせページ';
const expectedDescription = `${BLOG_SITE_NAME} へのお問い合わせはこちらからお送りください。`;

describe('contact page metadata', () => {
  it('titles the page after the contact form it hosts', async () => {
    const result = (await generateMetadata()).title;

    expect(result).toBe(expectedTitle);
  });

  it('describes the page as the way to send an enquiry', async () => {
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

  it('declares the contact page as its own canonical URL', async () => {
    const expectedCanonical = '/contact';

    const result = (await generateMetadata()).alternates?.canonical;

    expect(result).toBe(expectedCanonical);
  });
});
