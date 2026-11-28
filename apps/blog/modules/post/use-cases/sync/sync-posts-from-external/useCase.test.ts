import { describe, expect, it, vi } from 'vitest';
import { SyncError } from '../../shared';
import {
  createAuthorRecord,
  createPost,
  createPosts,
} from '../../shared/testing/factories';
import type { ExternalPostSource } from './externalPostSource';
import type { PostBatchRepository } from './postBatchRepository';
import { SyncPostsFromExternal } from './useCase';

describe('SyncPostsFromExternal', () => {
  const createMockExternalSource = (
    overrides: Partial<ExternalPostSource> = {}
  ): ExternalPostSource => ({
    fetchAll: vi.fn().mockResolvedValue({ posts: [], authors: [] }),
    ...overrides,
  });

  const createMockBatchRepository = (
    overrides: Partial<PostBatchRepository> = {}
  ): PostBatchRepository => ({
    upsertAll: vi.fn().mockResolvedValue({ skippedPostIds: [] }),
    ...overrides,
  });

  describe('execute', () => {
    it('excludes Markdown-owned posts from the synced output and count', async () => {
      const posts = createPosts(2);
      const externalSource = createMockExternalSource({
        fetchAll: vi.fn().mockResolvedValue({ posts, authors: [] }),
      });
      const repository = createMockBatchRepository({
        upsertAll: vi
          .fn()
          .mockResolvedValue({ skippedPostIds: [posts[0].id.getValue()] }),
      });
      const sut = new SyncPostsFromExternal(externalSource, repository, {
        warn: vi.fn(),
        error: vi.fn(),
      });

      const result = await sut.execute();

      expect(result.count).toBe(1);
      expect(result.syncedPosts.map((post) => post.id)).toEqual([
        posts[1].id.getValue(),
      ]);
    });

    it('syncs posts from external source', async () => {
      const posts = createPosts(3);
      const externalSource = createMockExternalSource({
        fetchAll: vi.fn().mockResolvedValue({ posts, authors: [] }),
      });
      const batchRepository = createMockBatchRepository();
      const sut = new SyncPostsFromExternal(externalSource, batchRepository, {
        warn: vi.fn(),
        error: vi.fn(),
      });

      const result = await sut.execute();

      expect(result.count).toBe(3);
      expect(result.syncedPosts).toHaveLength(3);
    });

    it('calls upsertAll with fetched posts and author records', async () => {
      const posts = createPosts(2);
      const authors = [createAuthorRecord()];
      const externalSource = createMockExternalSource({
        fetchAll: vi.fn().mockResolvedValue({ posts, authors }),
      });
      const upsertAll = vi.fn().mockResolvedValue({ skippedPostIds: [] });
      const batchRepository = createMockBatchRepository({ upsertAll });
      const sut = new SyncPostsFromExternal(externalSource, batchRepository, {
        warn: vi.fn(),
        error: vi.fn(),
      });

      await sut.execute();

      expect(upsertAll).toHaveBeenCalledWith(posts, authors);
    });

    it('does not call upsertAll when no posts are found', async () => {
      const externalSource = createMockExternalSource({
        fetchAll: vi.fn().mockResolvedValue({ posts: [], authors: [] }),
      });
      const upsertAll = vi.fn();
      const batchRepository = createMockBatchRepository({ upsertAll });
      const sut = new SyncPostsFromExternal(externalSource, batchRepository, {
        warn: vi.fn(),
        error: vi.fn(),
      });

      const result = await sut.execute();

      expect(upsertAll).not.toHaveBeenCalled();
      expect(result.count).toBe(0);
    });

    it('throws SyncError when external source fails', async () => {
      const externalSource = createMockExternalSource({
        fetchAll: vi.fn().mockRejectedValue(new Error('API error')),
      });
      const batchRepository = createMockBatchRepository();
      const sut = new SyncPostsFromExternal(externalSource, batchRepository, {
        warn: vi.fn(),
        error: vi.fn(),
      });

      await expect(sut.execute()).rejects.toThrow(SyncError);
    });

    it('throws SyncError when batch repository fails', async () => {
      const posts = createPosts(1);
      const externalSource = createMockExternalSource({
        fetchAll: vi.fn().mockResolvedValue({ posts, authors: [] }),
      });
      const batchRepository = createMockBatchRepository({
        upsertAll: vi.fn().mockRejectedValue(new Error('Database error')),
      });
      const sut = new SyncPostsFromExternal(externalSource, batchRepository, {
        warn: vi.fn(),
        error: vi.fn(),
      });

      await expect(sut.execute()).rejects.toThrow(SyncError);
    });

    it('maps synced posts to PostOutput', async () => {
      const post = createPost();
      const externalSource = createMockExternalSource({
        fetchAll: vi.fn().mockResolvedValue({ posts: [post], authors: [] }),
      });
      const batchRepository = createMockBatchRepository();
      const sut = new SyncPostsFromExternal(externalSource, batchRepository, {
        warn: vi.fn(),
        error: vi.fn(),
      });

      const result = await sut.execute();

      expect(result.syncedPosts[0].id).toBe(post.id.getValue());
      expect(result.syncedPosts[0].title).toBe(post.title.getValue());
    });
  });
});
