import { AsyncLocalStorage } from 'node:async_hooks';
import { describe, expect, it } from 'vitest';

import nextConfig from './next.config.mjs';

// Loading next/experimental/testing/server patches console.* to read
// AsyncLocalStorage from globalThis, which only the Next.js server runtime
// defines. Each test sets the global before loading the module, so console
// output, such as Next's reason for an invalid rewrite, keeps working.

describe('next.config rewrites', () => {
  it.each([
    {
      scenario: 'the routing canary',
      path: '/rewrite-canary/blog',
      destination: 'https://example.com/blog',
    },
    {
      scenario: 'an article under the routing canary',
      path: '/rewrite-canary/blog/abc/some-slug',
      destination: 'https://example.com/blog/abc/some-slug',
    },
  ])('rewrites $scenario to $destination', async ({ path, destination }) => {
    Object.assign(globalThis, { AsyncLocalStorage });
    const { getRewrittenUrl, unstable_getResponseFromNextConfig } =
      await import('next/experimental/testing/server');

    const response = await unstable_getResponseFromNextConfig({
      url: `https://example.com${path}`,
      nextConfig: { rewrites: nextConfig.rewrites },
    });

    expect(getRewrittenUrl(response)).toBe(destination);
  });

  it.each([
    { scenario: 'the canary prefix alone', path: '/rewrite-canary' },
    {
      scenario: 'another first segment under the canary prefix',
      path: '/rewrite-canary/settings',
    },
    { scenario: 'a path outside the canary prefix', path: '/api/content' },
  ])('does not rewrite $scenario', async ({ path }) => {
    Object.assign(globalThis, { AsyncLocalStorage });
    const { isRewrite, unstable_getResponseFromNextConfig } = await import(
      'next/experimental/testing/server'
    );

    const response = await unstable_getResponseFromNextConfig({
      url: `https://example.com${path}`,
      nextConfig: { rewrites: nextConfig.rewrites },
    });

    expect(isRewrite(response)).toBe(false);
  });
});
