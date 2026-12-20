import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  authors,
  posts,
} from '../../../../../../infrastructure/drizzle/schema';
import { Category, Slug, Title } from '../../../../domain';
import { createPost } from '../../../../use-cases/shared/testing/factories';
import { createDrizzleAuthorRow } from '../../../shared';
import {
  getTestDb,
  truncateAllTables,
} from '../../../shared/testing/testDatabase';
import { toPersistence } from '../../repositories/drizzle/mapper';
import { DrizzleFetchAllSlugsQueryService } from './fetchAllSlugsQueryService';
import { DrizzleFetchPostQueryService } from './fetchPostQueryService';
import { DrizzleFetchPostSummariesByCategoryQueryService } from './fetchPostSummariesByCategoryQueryService';
import { DrizzleFetchPostSummariesQueryService } from './fetchPostSummariesQueryService';
import { DrizzleSearchPostSummariesQueryService } from './searchPostSummariesQueryService';

describe('locale-scoped post reads', () => {
  beforeAll(truncateAllTables);
  afterEach(truncateAllTables);

  it('returns only the requested locale from detail, list, category, search, and slugs', async () => {
    const db = getTestDb();
    const author = createDrizzleAuthorRow();
    await db.insert(authors).values({
      uuid: author.uuid,
      name: author.name,
      avatarUrl: author.avatarUrl,
      updatedAt: author.updatedAt,
    });
    const japanesePost = createPost({
      title: Title.create('Locale 記事'),
      slug: Slug.create('japanese-slug'),
    });
    const englishPost = createPost({
      locale: 'en',
      title: Title.create('Locale article'),
      slug: Slug.create('english-slug'),
    });
    await db
      .insert(posts)
      .values([toPersistence(japanesePost), toPersistence(englishPost)]);
    const sut = {
      detail: new DrizzleFetchPostQueryService(db),
      list: new DrizzleFetchPostSummariesQueryService(db),
      category: new DrizzleFetchPostSummariesByCategoryQueryService(db),
      search: new DrizzleSearchPostSummariesQueryService(db),
      slugs: new DrizzleFetchAllSlugsQueryService(db),
    };
    const pagination = {
      locale: 'en' as const,
      page: 1,
      pageSize: 10,
      orderBy: 'desc' as const,
    };

    const [detail, list, category, search, slugs] = await Promise.all([
      sut.detail.fetchPost(englishPost.id, 'en'),
      sut.list.fetchPostSummaries(pagination),
      sut.category.fetchPostSummariesByCategory({
        ...pagination,
        category: Category.ENGINEERING,
      }),
      sut.search.searchPostSummaries({ ...pagination, query: 'Locale' }),
      sut.slugs.fetchAllSlugs({ locale: 'en', orderBy: 'desc' }),
    ]);

    expect(detail?.post.title.getValue()).toBe('Locale article');
    const englishSummaries = {
      posts: [
        expect.objectContaining({
          title: 'Locale article',
          slug: '550e8400-e29b-41d4-a716-446655440000/english-slug',
        }),
      ],
      totalCount: 1,
    };
    expect([list, category, search]).toEqual([
      englishSummaries,
      englishSummaries,
      englishSummaries,
    ]);
    expect(slugs).toEqual([
      {
        id: '550e8400-e29b-41d4-a716-446655440000',
        slug: 'english-slug',
        revisionDate: '2024-01-15',
      },
    ]);
  });
});
