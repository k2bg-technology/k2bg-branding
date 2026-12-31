import { describe, expect, it, vi } from 'vitest';

import { BLOG_SITE_NAME } from '../../siteMetadata';

import Page, { generateMetadata } from './page';

const { defaultOgImageUrl } = vi.hoisted(() => ({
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
}));

const expectedTitle = 'お問い合わせページ';
const expectedDescription = `${BLOG_SITE_NAME} へのお問い合わせはこちらからお送りください。`;

function createProps(locale = 'ja') {
  return {
    params: Promise.resolve({ locale }),
    searchParams: Promise.resolve({}),
  };
}

describe('contact page metadata', () => {
  it('titles the page after the contact form it hosts', async () => {
    const result = (await generateMetadata(createProps())).title;

    expect(result).toBe(expectedTitle);
  });

  it('describes the page as the way to send an enquiry', async () => {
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

  it('declares the contact page as its own canonical URL', async () => {
    const expectedCanonical = '/contact';

    const result = (await generateMetadata(createProps())).alternates
      ?.canonical;

    expect(result).toBe(expectedCanonical);
  });
});

describe('contact page of an unpublished locale', () => {
  it('has no metadata', async () => {
    const result = generateMetadata(createProps('en'));

    await expect(result).rejects.toThrow('NEXT_NOT_FOUND');
  });

  it('is rejected', async () => {
    const result = Page(createProps('en'));

    await expect(result).rejects.toThrow('NEXT_NOT_FOUND');
  });
});
