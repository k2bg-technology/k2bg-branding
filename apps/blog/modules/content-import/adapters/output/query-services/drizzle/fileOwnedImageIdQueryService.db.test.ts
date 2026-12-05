import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  affiliates,
  authors,
  media,
  posts,
} from '../../../../../../infrastructure/drizzle/schema';
import {
  createDrizzleAuthorRow,
  createDrizzlePostRow,
} from '../../../../../post/adapters/shared/testing/factories';
import {
  getTestDb,
  truncateAllTables,
} from '../../../../../post/adapters/shared/testing/testDatabase';
import { DrizzleFileOwnedImageIdQueryService } from './fileOwnedImageIdQueryService';

describe('DrizzleFileOwnedImageIdQueryService', () => {
  beforeAll(truncateAllTables);
  afterEach(truncateAllTables);

  it('returns unique Markdown post, media, and affiliate IDs, including archived rows', async () => {
    const database = getTestDb();
    const publishedPostId = '550e8400-e29b-41d4-a716-446655440001';
    const archivedPostId = '550e8400-e29b-41d4-a716-446655440002';
    const notionPostId = '550e8400-e29b-41d4-a716-446655440003';
    const activeMediaId = '550e8400-e29b-41d4-a716-446655440004';
    const archivedMediaId = '550e8400-e29b-41d4-a716-446655440005';
    const activeAffiliateId = '550e8400-e29b-41d4-a716-446655440006';
    const archivedAffiliateId = '550e8400-e29b-41d4-a716-446655440007';
    const updatedAt = new Date('2024-01-01T00:00:00Z');
    const author = createDrizzleAuthorRow();
    const publishedPost = createDrizzlePostRow({
      uuid: publishedPostId,
      source: 'MARKDOWN',
      status: 'PUBLISHED',
      authorId: author.uuid,
    });
    await database.insert(authors).values(author);
    await database.insert(posts).values([
      publishedPost,
      { ...publishedPost, id: 2, locale: 'en' },
      {
        ...publishedPost,
        id: 3,
        uuid: archivedPostId,
        locale: 'en',
        status: 'ARCHIVED',
      },
      { ...publishedPost, id: 4, uuid: notionPostId, source: 'NOTION' },
    ]);
    const activeMedia = {
      id: activeMediaId,
      source: 'NOTION',
      type: 'IMAGE',
      name: 'Image',
      sourceUrl: 'https://example.com/image.png',
      width: 640,
      height: 480,
      updatedAt,
    } satisfies typeof media.$inferInsert;
    await database.insert(media).values([
      activeMedia,
      {
        ...activeMedia,
        id: archivedMediaId,
        source: 'MARKDOWN',
        archivedAt: updatedAt,
      },
      { ...activeMedia, id: publishedPostId },
    ]);
    const activeAffiliate = {
      id: activeAffiliateId,
      source: 'NOTION',
      type: 'TEXT',
      name: 'Affiliate link',
      targetUrl: 'https://example.com/product',
      provider: 'Example',
      updatedAt,
    } satisfies typeof affiliates.$inferInsert;
    await database.insert(affiliates).values([
      activeAffiliate,
      {
        ...activeAffiliate,
        id: archivedAffiliateId,
        source: 'MARKDOWN',
        archivedAt: updatedAt,
      },
    ]);
    const sut = new DrizzleFileOwnedImageIdQueryService(database);

    const result = await sut.fetchFileOwnedImageIds();

    expect(result.toSorted()).toEqual([
      publishedPostId,
      archivedPostId,
      activeMediaId,
      archivedMediaId,
      activeAffiliateId,
      archivedAffiliateId,
    ]);
  });
});
