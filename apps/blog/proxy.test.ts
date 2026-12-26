import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { config, proxy } from './proxy';

const { mockGetSessionCookie } = vi.hoisted(() => ({
  mockGetSessionCookie: vi.fn(),
}));

vi.mock('better-auth/cookies', () => ({
  getSessionCookie: mockGetSessionCookie,
}));

describe('proxy', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('redirects to login when the session cookie is absent', () => {
    mockGetSessionCookie.mockReturnValue(null);
    const request = new NextRequest(new URL('http://localhost/settings'));

    const response = proxy(request);

    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe('http://localhost/login');
  });

  it('allows the request when the session cookie is present', () => {
    mockGetSessionCookie.mockReturnValue('session-token');
    const request = new NextRequest(new URL('http://localhost/settings'));

    const response = proxy(request);

    expect(response.headers.get('location')).toBeNull();
  });

  it('redirects a probe request to the routing canary without caching the redirect', () => {
    const request = new NextRequest(
      new URL('http://localhost/rewrite-canary/blog'),
      { headers: { 'x-blog-proxy-probe': '1' } }
    );

    const response = proxy(request);

    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe('http://localhost/blog');
    expect(response.headers.get('cache-control')).toBe('private, no-store');
  });

  it.each<{
    scenario: string;
    headers: Record<string, string>;
    expectedAcceptLanguage: string;
    expectedLocaleCookie: string;
  }>([
    {
      scenario: 'the language signals it received',
      headers: {
        'accept-language': 'en-US,en;q=0.9',
        cookie: 'BLOG_LOCALE=en',
      },
      expectedAcceptLanguage: 'en-US,en;q=0.9',
      expectedLocaleCookie: 'en',
    },
    {
      scenario: 'missing language signals',
      headers: {},
      expectedAcceptLanguage: 'none',
      expectedLocaleCookie: 'none',
    },
  ])(
    'reports $scenario on a probe redirect',
    ({ headers, expectedAcceptLanguage, expectedLocaleCookie }) => {
      const request = new NextRequest(
        new URL('http://localhost/rewrite-canary/blog'),
        { headers: { 'x-blog-proxy-probe': '1', ...headers } }
      );

      const response = proxy(request);

      expect(response.headers.get('x-blog-proxy-probe-accept-language')).toBe(
        expectedAcceptLanguage
      );
      expect(response.headers.get('x-blog-proxy-probe-locale-cookie')).toBe(
        expectedLocaleCookie
      );
    }
  );

  it('passes a routing canary request without the probe header through when no session exists', () => {
    mockGetSessionCookie.mockReturnValue(null);
    const request = new NextRequest(
      new URL('http://localhost/rewrite-canary/blog')
    );

    const response = proxy(request);

    expect(response.status).toBe(200);
    expect(response.headers.get('location')).toBeNull();
  });

  it('redirects a settings request to login when it carries the probe header and no session', () => {
    mockGetSessionCookie.mockReturnValue(null);
    const request = new NextRequest(new URL('http://localhost/settings'), {
      headers: { 'x-blog-proxy-probe': '1' },
    });

    const response = proxy(request);

    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe('http://localhost/login');
  });
});

describe('config.matcher', () => {
  it.each<{
    scenario: string;
    url: string;
    headers: Record<string, string>;
    expected: boolean;
  }>([
    {
      scenario: 'a document request to the routing canary',
      url: '/rewrite-canary/blog',
      headers: {},
      expected: true,
    },
    {
      scenario: 'an RSC request to the routing canary',
      url: '/rewrite-canary/blog',
      headers: { rsc: '1' },
      expected: false,
    },
    {
      scenario: 'an article under the routing canary',
      url: '/rewrite-canary/blog/abc/some-slug',
      headers: {},
      expected: false,
    },
    {
      scenario: 'the blog list page',
      url: '/blog',
      headers: {},
      expected: false,
    },
    {
      scenario: 'a settings page',
      url: '/settings',
      headers: {},
      expected: true,
    },
    {
      scenario: 'an RSC request to a settings page',
      url: '/settings',
      headers: { rsc: '1' },
      expected: true,
    },
  ])('returns $expected for $scenario', async ({ url, headers, expected }) => {
    const { unstable_doesMiddlewareMatch } = await import(
      'next/experimental/testing/server'
    );

    const matches = unstable_doesMiddlewareMatch({ config, url, headers });

    expect(matches).toBe(expected);
  });
});
