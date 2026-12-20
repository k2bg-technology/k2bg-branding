import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { PostStatus } from '../../../../domain';
import { createPost } from '../../../../use-cases/shared/testing/factories';
import {
  getTestDb,
  truncateAllTables,
} from '../../../shared/testing/testDatabase';
import { DrizzlePostBatchRepository } from '../../repositories/drizzle/postBatchRepository';
import { DrizzleFetchPostQueryService } from './fetchPostQueryService';
import { DrizzleFetchPostSummariesByCategoryQueryService } from './fetchPostSummariesByCategoryQueryService';
import { DrizzleFetchPostSummariesQueryService } from './fetchPostSummariesQueryService';
import { DrizzleSearchPostSummariesQueryService } from './searchPostSummariesQueryService';

describe('public post visibility', () => {
  beforeAll(truncateAllTables);
  afterEach(truncateAllTables);

  it.each([
    PostStatus.IDEA,
    PostStatus.DRAFT,
    PostStatus.PREVIEW,
    PostStatus.ARCHIVED,
  ])(
    'excludes %s posts from detail, list, category, and search',
    async (status) => {
      const post = createPost({ status });
      const db = getTestDb();
      await new DrizzlePostBatchRepository(db).upsertAll([post], []);
      const sut = {
        detail: new DrizzleFetchPostQueryService(db),
        list: new DrizzleFetchPostSummariesQueryService(db),
        category: new DrizzleFetchPostSummariesByCategoryQueryService(db),
        search: new DrizzleSearchPostSummariesQueryService(db),
      };
      const pagination = {
        locale: 'ja' as const,
        page: 1,
        pageSize: 10,
        orderBy: 'desc' as const,
      };

      const results = await Promise.all([
        sut.detail.fetchPost(post.id, 'ja'),
        sut.list.fetchPostSummaries(pagination),
        sut.category.fetchPostSummariesByCategory({
          ...pagination,
          category: post.category,
        }),
        sut.search.searchPostSummaries({ ...pagination, query: 'Test' }),
      ]);

      expect(results).toEqual([
        null,
        { posts: [], totalCount: 0 },
        { posts: [], totalCount: 0 },
        { posts: [], totalCount: 0 },
      ]);
    }
  );
});
