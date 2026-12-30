import { revalidatePath } from 'next/cache';
import { describe, expect, it, vi } from 'vitest';
import { revalidateBlogPages, revalidateBlogPath } from './revalidation';

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}));

vi.mock('logger', () => ({
  logger: {
    child: () => ({ error: vi.fn(), info: vi.fn() }),
  },
}));

const mockRevalidatePath = vi.mocked(revalidatePath);

describe('revalidateBlogPages', () => {
  it('revalidates every blog page, the feed, and the sitemap', () => {
    mockRevalidatePath.mockClear();

    revalidateBlogPages();

    expect(mockRevalidatePath.mock.calls).toEqual([
      ['/[locale]/blog', 'page'],
      ['/[locale]/blog/[id]/[slug]', 'page'],
      ['/[locale]/category/[category]', 'page'],
      ['/[locale]/concept', 'page'],
      ['/[locale]/feed.xml', 'layout'],
      ['/sitemap.xml'],
    ]);
  });

  it('rethrows when revalidatePath fails', () => {
    const revalidationError = new Error('Revalidation failed');
    mockRevalidatePath.mockImplementationOnce(() => {
      throw revalidationError;
    });

    expect(() => revalidateBlogPages()).toThrow(revalidationError);
  });
});

describe('revalidateBlogPath', () => {
  it.each([
    { path: '/blog', expected: '/ja/blog' },
    { path: '/blog/abc/my-post', expected: '/ja/blog/abc/my-post' },
    { path: '/category/DESIGN', expected: '/ja/category/DESIGN' },
    { path: '/en/blog', expected: '/en/blog' },
    { path: '/ja/blog/abc/my-post', expected: '/ja/blog/abc/my-post' },
    { path: '/sitemap.xml', expected: '/sitemap.xml' },
    { path: '/', expected: '/' },
  ])('revalidates $expected for $path', ({ path, expected }) => {
    mockRevalidatePath.mockClear();

    revalidateBlogPath(path);

    expect(mockRevalidatePath.mock.calls).toEqual([[expected]]);
  });

  it.each(['/feed.xml', '/feed.xml/', '/ja/feed.xml', '/en/feed.xml'])(
    'revalidates the feed by its route pattern for %s',
    (path) => {
      mockRevalidatePath.mockClear();

      revalidateBlogPath(path);

      expect(mockRevalidatePath.mock.calls).toEqual([
        ['/[locale]/feed.xml', 'layout'],
      ]);
    }
  );

  it('rethrows when revalidatePath fails', () => {
    const revalidationError = new Error('Revalidation failed');
    mockRevalidatePath.mockImplementationOnce(() => {
      throw revalidationError;
    });

    expect(() => revalidateBlogPath('/blog/my-post')).toThrow(
      revalidationError
    );
  });
});
