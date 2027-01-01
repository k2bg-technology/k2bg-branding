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

  it.each(['/settings', '/%73ettings'])(
    'redirects %s to login when the session cookie is absent',
    (path) => {
      mockGetSessionCookie.mockReturnValue(null);
      const request = new NextRequest(new URL(path, 'http://localhost'));

      const response = proxy(request);

      expect(response.status).toBe(307);
      expect(response.headers.get('location')).toBe('http://localhost/login');
    }
  );

  it('allows the request when the session cookie is present', () => {
    mockGetSessionCookie.mockReturnValue('session-token');
    const request = new NextRequest(new URL('http://localhost/settings'));

    const response = proxy(request);

    expect(response.headers.get('location')).toBeNull();
  });

  it.each([
    {
      path: '/category/DESIGN?page=2',
      destination: '/ja/category/DESIGN?page=2',
    },
    {
      path: '/search?query=a%26b&page=3',
      destination: '/ja/search?query=a%26b&page=3',
    },
  ])(
    'serves $path from $destination without a session',
    async ({ path, destination }) => {
      const { getRewrittenUrl } = await import(
        'next/experimental/testing/server'
      );
      mockGetSessionCookie.mockReturnValue(null);
      const request = new NextRequest(new URL(path, 'http://localhost'));

      const response = proxy(request);

      expect(getRewrittenUrl(response)).toBe(`http://localhost${destination}`);
    }
  );
});

describe('config.matcher', () => {
  it.each<{
    scenario: string;
    url: string;
    headers: Record<string, string>;
    expected: boolean;
  }>([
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
    {
      scenario: 'an RSC request to a category page',
      url: '/category/DESIGN?page=2',
      headers: { rsc: '1' },
      expected: true,
    },
    {
      scenario: 'an RSC request to the search page',
      url: '/search?query=a&page=2',
      headers: { rsc: '1' },
      expected: true,
    },
    {
      scenario: 'a document request to a category page',
      url: '/category/DESIGN?page=2',
      headers: {},
      expected: false,
    },
  ])('returns $expected for $scenario', async ({ url, headers, expected }) => {
    const { unstable_doesMiddlewareMatch } = await import(
      'next/experimental/testing/server'
    );

    const matches = unstable_doesMiddlewareMatch({ config, url, headers });

    expect(matches).toBe(expected);
  });
});
