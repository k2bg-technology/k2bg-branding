import { AsyncLocalStorage } from 'node:async_hooks';
import { describe, expect, it } from 'vitest';

import nextConfig from './next.config.mjs';

// Loading next/experimental/testing/server patches console.* to read
// AsyncLocalStorage from globalThis, which only the Next.js server runtime
// defines. Each test sets the global before loading the module, so console
// output, such as Next's reason for an invalid rewrite, keeps working.

async function getConfigResponse(path: string) {
  Object.assign(globalThis, { AsyncLocalStorage });
  const {
    getRedirectUrl,
    getRewrittenUrl,
    unstable_getResponseFromNextConfig,
  } = await import('next/experimental/testing/server');
  const response = await unstable_getResponseFromNextConfig({
    url: `https://example.com${path}`,
    nextConfig: {
      redirects: nextConfig.redirects,
      rewrites: nextConfig.rewrites,
    },
  });

  return {
    status: response.status,
    redirectUrl: getRedirectUrl(response),
    rewrittenUrl: getRewrittenUrl(response),
  };
}

describe('next.config rewrites', () => {
  it.each([
    { path: '/blog', destination: '/ja/blog' },
    { path: '/blog/abc/some-slug', destination: '/ja/blog/abc/some-slug' },
    { path: '/feed.xml', destination: '/ja/feed.xml' },
    { path: '/nope', destination: '/ja/nope' },
    { path: '/apiary', destination: '/ja/apiary' },
    { path: '/english', destination: '/ja/english' },
  ])('serves $path from $destination', async ({ path, destination }) => {
    const result = await getConfigResponse(path);

    expect(result.rewrittenUrl).toBe(`https://example.com${destination}`);
  });

  it.each(['/en/blog', '/en/feed.xml', '/api/content', '/_next/static/a.js'])(
    'leaves %s alone',
    async (path) => {
      const result = await getConfigResponse(path);

      expect(result).toMatchObject({ redirectUrl: null, rewrittenUrl: null });
    }
  );
});

describe('next.config redirects', () => {
  it.each([
    { path: '/', status: 308, destination: '/blog' },
    { path: '/en', status: 308, destination: '/en/blog' },
    { path: '/ja', status: 307, destination: '/blog' },
    { path: '/ja/blog?x=1', status: 307, destination: '/blog?x=1' },
  ])(
    'redirects $path to $destination with $status',
    async ({ path, status, destination }) => {
      const result = await getConfigResponse(path);

      expect(result.status).toBe(status);
      expect(result.redirectUrl).toBe(`https://example.com${destination}`);
    }
  );
});
