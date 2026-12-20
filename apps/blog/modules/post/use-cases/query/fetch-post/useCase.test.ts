import { describe, expect, it, vi } from 'vitest';
import { Slug } from '../../../domain';
import type { AuthorOutput } from '../../shared';
import { PostNotFoundError } from '../../shared';
import { createPost } from '../../shared/testing/factories';
import type { FetchPostQueryService } from './queryService';
import { FetchPost } from './useCase';

describe('FetchPost', () => {
  const createMockQueryService = (
    overrides: Partial<FetchPostQueryService> = {}
  ): FetchPostQueryService => ({
    fetchPost: vi.fn().mockResolvedValue(null),
    ...overrides,
  });

  const createMockAuthor = (): AuthorOutput => ({
    id: '660e8400-e29b-41d4-a716-446655440000',
    name: 'Test Author',
    avatarUrl: 'https://example.com/avatar.jpg',
  });

  describe('execute', () => {
    it('resolves by ID and returns the stored new slug for the canonical URL', async () => {
      const post = createPost({ slug: Slug.create('new-slug') });
      const sut = new FetchPost({
        fetchPost: async (id) =>
          id.getValue() === '550e8400-e29b-41d4-a716-446655440000'
            ? { post, author: null, translations: [] }
            : null,
      });

      const result = await sut.execute({
        locale: 'ja',
        id: '550e8400-e29b-41d4-a716-446655440000',
      });

      expect(result.post.slug).toBe(
        '550e8400-e29b-41d4-a716-446655440000/new-slug'
      );
    });

    it('returns post when found', async () => {
      const post = createPost();
      const author = createMockAuthor();
      const queryService = createMockQueryService({
        fetchPost: vi
          .fn()
          .mockResolvedValue({ post, author, translations: [] }),
      });
      const sut = new FetchPost(queryService);

      const result = await sut.execute({
        locale: 'ja',
        id: post.id.getValue(),
      });

      expect(result.post.id).toBe(post.id.getValue());
      expect(result.post.title).toBe(post.title.getValue());
      expect(result.post.author).toEqual(author);
    });

    it('returns post with null author when author not available', async () => {
      const post = createPost();
      const queryService = createMockQueryService({
        fetchPost: vi.fn().mockResolvedValue({
          post,
          author: null,
          translations: [],
        }),
      });
      const sut = new FetchPost(queryService);

      const result = await sut.execute({
        locale: 'ja',
        id: post.id.getValue(),
      });

      expect(result.post.id).toBe(post.id.getValue());
      expect(result.post.author).toBeNull();
    });

    it("returns each translation's slug in the '<id>/<slug>' form", async () => {
      const sut = new FetchPost(
        createMockQueryService({
          fetchPost: vi.fn().mockResolvedValue({
            post: createPost(),
            author: null,
            translations: [{ locale: 'en', slug: 'english-slug' }],
          }),
        })
      );

      const result = await sut.execute({
        id: '550e8400-e29b-41d4-a716-446655440000',
        locale: 'ja',
      });

      expect(result.translations).toEqual([
        {
          locale: 'en',
          slug: '550e8400-e29b-41d4-a716-446655440000/english-slug',
        },
      ]);
    });

    it('throws PostNotFoundError when post does not exist', async () => {
      const queryService = createMockQueryService({
        fetchPost: vi.fn().mockResolvedValue(null),
      });
      const sut = new FetchPost(queryService);

      await expect(
        sut.execute({
          locale: 'ja',
          id: '550e8400-e29b-41d4-a716-446655440000',
        })
      ).rejects.toThrow(PostNotFoundError);
    });
  });
});
