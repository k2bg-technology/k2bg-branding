import { eq, isNull, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { afterEach, assert, beforeAll, describe, expect, it, vi } from 'vitest';
import * as schema from '../../../../../../infrastructure/drizzle/schema';
import {
  affiliates,
  authors,
  contentImports,
  media,
  posts,
} from '../../../../../../infrastructure/drizzle/schema';
import { contentBundleToAffiliates } from '../../../../../affiliate/adapters/input/content-bundle/mapper';
import { bundleAffiliateItems } from '../../../../../affiliate/adapters/shared/testing/bundleFixtures';
import { contentBundleToMedia } from '../../../../../media/adapters/input/content-bundle/mapper';
import { bundleMediaItems } from '../../../../../media/adapters/shared/testing/bundleFixtures';
import { DrizzlePostBatchRepository } from '../../../../../post/adapters/output/repositories/drizzle/postBatchRepository';
import { RepositoryError } from '../../../../../post/adapters/shared';
import {
  getTestDb,
  truncateAllTables,
} from '../../../../../post/adapters/shared/testing/testDatabase';
import { AuthorId, PostId, Slug, Title } from '../../../../../post/domain';
import { createPost } from '../../../../../post/use-cases/shared/testing/factories';
import { DrizzleContentImportRepository } from './contentImportRepository';

const commitSha = 'a'.repeat(40);
const input = {
  commitSha,
  formatVersion: 1,
  locale: 'ja',
  authors: [],
  media: [],
  affiliates: [],
};

function createEmbedInput() {
  const mappedMedia = contentBundleToMedia(bundleMediaItems);
  const mappedAffiliates = contentBundleToAffiliates(bundleAffiliateItems);
  assert(mappedMedia.success);
  assert(mappedAffiliates.success);
  return { media: mappedMedia.media, affiliates: mappedAffiliates.affiliates };
}

async function seedNotionAndMarkdownRows(
  repository: DrizzleContentImportRepository
) {
  const notion = createPost({
    id: PostId.create('550e8400-e29b-41d4-a716-446655440001'),
  });
  await new DrizzlePostBatchRepository(getTestDb()).upsertAll([notion], []);
  const markdown = createPost();
  await repository.replaceAll({ ...input, posts: [markdown] });
  await repository.replaceAll({ ...input, locale: 'en', posts: [markdown] });
}

describe('DrizzleContentImportRepository', () => {
  beforeAll(truncateAllTables);
  afterEach(truncateAllTables);

  it('imports an authorless post with a placeholder and records the successful import', async () => {
    const post = createPost({
      authorId: AuthorId.create('00000000-0000-4000-a000-000000000000'),
    });
    const sut = new DrizzleContentImportRepository(getTestDb());

    const { upsertedCount, unpublishedCount, takenOverPostIds } =
      await sut.replaceAll({ ...input, posts: [post] });

    expect({ upsertedCount, unpublishedCount, takenOverPostIds }).toEqual({
      upsertedCount: 1,
      unpublishedCount: 0,
      takenOverPostIds: [],
    });
    expect(await getTestDb().select().from(posts)).toEqual([
      expect.objectContaining({
        uuid: post.id.getValue(),
        source: 'MARKDOWN',
        locale: 'ja',
      }),
    ]);
    expect(await getTestDb().select().from(authors)).toEqual([
      expect.objectContaining({
        uuid: post.authorId.getValue(),
        name: 'Unknown Author',
      }),
    ]);
    expect(await getTestDb().select().from(contentImports)).toEqual([
      expect.objectContaining({
        commitSha,
        formatVersion: 1,
        upsertedCount: 1,
        unpublishedCount: 0,
      }),
    ]);
  });

  it('stores supplied authors, replacing the values of an existing author', async () => {
    const existingAuthorId = '660e8400-e29b-41d4-a716-446655440001';
    const newAuthorId = '660e8400-e29b-41d4-a716-446655440002';
    await getTestDb()
      .insert(authors)
      .values({
        uuid: existingAuthorId,
        name: 'Old name',
        avatarUrl: 'https://example.com/old.png',
        updatedAt: new Date('2024-01-01T00:00:00Z'),
      });
    const sut = new DrizzleContentImportRepository(getTestDb());

    await sut.replaceAll({
      ...input,
      posts: [
        createPost({ authorId: AuthorId.create(existingAuthorId) }),
        createPost({
          id: PostId.create('550e8400-e29b-41d4-a716-446655440002'),
          authorId: AuthorId.create(newAuthorId),
        }),
      ],
      authors: [
        {
          id: existingAuthorId,
          name: 'New name',
          avatarUrl: 'https://example.com/new.png',
        },
        { id: newAuthorId, name: 'Second author', avatarUrl: null },
      ],
    });

    const storedAuthors = await getTestDb()
      .select({
        uuid: authors.uuid,
        name: authors.name,
        avatarUrl: authors.avatarUrl,
      })
      .from(authors)
      .orderBy(authors.uuid);
    expect(storedAuthors).toEqual([
      {
        uuid: existingAuthorId,
        name: 'New name',
        avatarUrl: 'https://example.com/new.png',
      },
      { uuid: newAuthorId, name: 'Second author', avatarUrl: null },
    ]);
  });

  it('takes ownership of a Notion post and overwrites its file values', async () => {
    const original = createPost();
    await new DrizzlePostBatchRepository(getTestDb()).upsertAll([original], []);
    const replacement = createPost({
      title: Title.create('File title'),
      slug: Slug.create('new-slug'),
      authorId: AuthorId.create('660e8400-e29b-41d4-a716-446655440001'),
      createdAt: new Date('2023-01-01T00:00:00Z'),
    });
    const sut = new DrizzleContentImportRepository(getTestDb());

    const result = await sut.replaceAll({ ...input, posts: [replacement] });

    expect(result.takenOverPostIds).toEqual([original.id.getValue()]);
    expect(await getTestDb().select().from(posts)).toEqual([
      expect.objectContaining({
        source: 'MARKDOWN',
        title: 'File title',
        slug: 'new-slug',
        authorId: '660e8400-e29b-41d4-a716-446655440001',
        createdAt: new Date('2023-01-01T00:00:00Z'),
      }),
    ]);
  });

  it.each([
    {
      scenario: 'a non-empty',
      incomingPosts: [
        createPost({
          id: PostId.create('550e8400-e29b-41d4-a716-446655440002'),
        }),
      ],
    },
    { scenario: 'an empty', incomingPosts: [] },
  ])(
    'archives withdrawn Markdown rows with $scenario published set and preserves Notion rows and other locales',
    async ({ incomingPosts }) => {
      const sut = new DrizzleContentImportRepository(getTestDb());
      await seedNotionAndMarkdownRows(sut);
      const beforeRows = await getTestDb().select().from(posts);
      const unchangedRows = beforeRows.filter(
        (row) => row.source === 'NOTION' || row.locale === 'en'
      );

      const result = await sut.replaceAll({ ...input, posts: incomingPosts });

      const storedRows = await getTestDb().select().from(posts);
      expect(result.unpublishedCount).toBe(1);
      expect(storedRows).toHaveLength(3 + incomingPosts.length);
      expect(storedRows).toEqual(expect.arrayContaining(unchangedRows));
      expect(storedRows).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            uuid: '550e8400-e29b-41d4-a716-446655440000',
            locale: 'ja',
            status: 'ARCHIVED',
            source: 'MARKDOWN',
          }),
        ])
      );
      expect(await getTestDb().select().from(contentImports)).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ unpublishedCount: 1 }),
        ])
      );
    }
  );

  it('does not count an already archived post on a later import', async () => {
    const sut = new DrizzleContentImportRepository(getTestDb());
    await sut.replaceAll({ ...input, posts: [createPost()] });
    await sut.replaceAll({ ...input, posts: [] });
    const archivedRows = await getTestDb().select().from(posts);

    const result = await sut.replaceAll({ ...input, posts: [] });

    expect(result.unpublishedCount).toBe(0);
    expect(await getTestDb().select().from(posts)).toEqual(archivedRows);
  });

  it('restores an archived post to published when it returns to the bundle', async () => {
    const sut = new DrizzleContentImportRepository(getTestDb());
    const post = createPost();
    await sut.replaceAll({ ...input, posts: [post] });
    await sut.replaceAll({ ...input, posts: [] });

    await sut.replaceAll({ ...input, posts: [post] });

    expect(await getTestDb().select().from(posts)).toEqual([
      expect.objectContaining({
        uuid: post.id.getValue(),
        locale: 'ja',
        status: 'PUBLISHED',
        source: 'MARKDOWN',
      }),
    ]);
  });

  it('keeps a withdrawn file-owned post archived across the next Notion sync', async () => {
    const original = createPost();
    const notionRepository = new DrizzlePostBatchRepository(getTestDb());
    await notionRepository.upsertAll([original], []);
    const sut = new DrizzleContentImportRepository(getTestDb());
    const replacement = createPost({ title: Title.create('File title') });

    await sut.replaceAll({ ...input, posts: [replacement] });
    await sut.replaceAll({ ...input, posts: [] });
    await notionRepository.upsertAll([original], []);

    expect(await getTestDb().select().from(posts)).toEqual([
      expect.objectContaining({
        uuid: original.id.getValue(),
        locale: 'ja',
        status: 'ARCHIVED',
        source: 'MARKDOWN',
        title: 'File title',
      }),
    ]);
  });

  it('rolls back posts, authors, media, affiliates, and the audit when the audit write fails', async () => {
    const sut = new DrizzleContentImportRepository(getTestDb());
    const embeds = createEmbedInput();
    await sut.replaceAll({
      ...input,
      posts: [createPost()],
      media: embeds.media.slice(0, 1),
      affiliates: embeds.affiliates.slice(0, 1),
    });
    const beforePosts = await getTestDb().select().from(posts);
    const beforeAuthors = await getTestDb().select().from(authors);
    const beforeImports = await getTestDb().select().from(contentImports);
    const beforeMedia = await getTestDb().select().from(media);
    const beforeAffiliates = await getTestDb().select().from(affiliates);

    await expect(
      sut.replaceAll({
        ...input,
        formatVersion: 1.5,
        media: embeds.media.slice(1),
        affiliates: embeds.affiliates.slice(1, 2),
        posts: [
          createPost({
            id: PostId.create('550e8400-e29b-41d4-a716-446655440002'),
          }),
        ],
        authors: [
          {
            id: '660e8400-e29b-41d4-a716-446655440001',
            name: 'New author',
            avatarUrl: null,
          },
        ],
      })
    ).rejects.toThrow(RepositoryError);

    expect(await getTestDb().select().from(posts)).toEqual(beforePosts);
    expect(await getTestDb().select().from(authors)).toEqual(beforeAuthors);
    expect(await getTestDb().select().from(media)).toEqual(beforeMedia);
    expect(await getTestDb().select().from(affiliates)).toEqual(
      beforeAffiliates
    );
    expect(await getTestDb().select().from(contentImports)).toEqual(
      beforeImports
    );
  });

  it('updates the stored URLs when a video and text affiliate return with the same IDs', async () => {
    const database = getTestDb();
    const sut = new DrizzleContentImportRepository(database);
    const video = bundleMediaItems.find((item) => item.type === 'VIDEO');
    const textAffiliate = bundleAffiliateItems.find(
      (item) => item.type === 'TEXT'
    );
    assert(video);
    assert(textAffiliate);
    const originalMedia = contentBundleToMedia([video]);
    const originalAffiliates = contentBundleToAffiliates([textAffiliate]);
    const updatedMedia = contentBundleToMedia([
      { ...video, sourceUrl: 'https://example.com/updated-video.mp4' },
    ]);
    const updatedAffiliates = contentBundleToAffiliates([
      { ...textAffiliate, targetUrl: 'https://example.com/updated-text' },
    ]);
    assert(originalMedia.success);
    assert(originalAffiliates.success);
    assert(updatedMedia.success);
    assert(updatedAffiliates.success);
    await sut.replaceAll({
      ...input,
      posts: [],
      media: originalMedia.media,
      affiliates: originalAffiliates.affiliates,
    });

    await sut.replaceAll({
      ...input,
      posts: [],
      media: updatedMedia.media,
      affiliates: updatedAffiliates.affiliates,
    });

    expect(
      await database
        .select({ sourceUrl: media.sourceUrl })
        .from(media)
        .where(eq(media.id, video.id))
    ).toEqual([{ sourceUrl: 'https://example.com/updated-video.mp4' }]);
    expect(
      await database
        .select({ targetUrl: affiliates.targetUrl })
        .from(affiliates)
        .where(eq(affiliates.id, textAffiliate.id))
    ).toEqual([{ targetUrl: 'https://example.com/updated-text' }]);
  });

  it('archives and counts withdrawn Markdown embeds while preserving Notion rows', async () => {
    const database = getTestDb();
    const sut = new DrizzleContentImportRepository(database);
    const embeds = createEmbedInput();
    await sut.replaceAll({ ...input, ...embeds, posts: [] });
    await database.insert(media).values({
      id: '550e8400-e29b-41d4-a716-446655440103',
      source: 'NOTION',
      type: 'IMAGE',
      name: 'Notion image',
      sourceUrl: 'https://example.com/notion.png',
      width: 640,
      height: 480,
      updatedAt: new Date('2024-01-01T00:00:00Z'),
    });
    await database
      .update(affiliates)
      .set({ source: 'NOTION' })
      .where(eq(affiliates.id, '550e8400-e29b-41d4-a716-446655440204'));

    const result = await sut.replaceAll({
      ...input,
      posts: [],
      media: embeds.media.slice(0, 1),
      affiliates: embeds.affiliates.slice(0, 1),
    });

    expect(result).toMatchObject({
      mediaUpsertedCount: 1,
      mediaArchivedCount: 1,
      affiliateUpsertedCount: 1,
      affiliateArchivedCount: 3,
    });
    expect(
      await database
        .select({ id: media.id, source: media.source })
        .from(media)
        .where(isNull(media.archivedAt))
        .orderBy(media.id)
    ).toEqual([
      { id: '550e8400-e29b-41d4-a716-446655440101', source: 'MARKDOWN' },
      { id: '550e8400-e29b-41d4-a716-446655440103', source: 'NOTION' },
    ]);
    expect(
      await database
        .select({ id: affiliates.id, source: affiliates.source })
        .from(affiliates)
        .where(isNull(affiliates.archivedAt))
        .orderBy(affiliates.id)
    ).toEqual([
      { id: '550e8400-e29b-41d4-a716-446655440201', source: 'MARKDOWN' },
      { id: '550e8400-e29b-41d4-a716-446655440204', source: 'NOTION' },
    ]);
  });

  it('does not count or update archived embeds on a repeated import', async () => {
    const database = getTestDb();
    const sut = new DrizzleContentImportRepository(database);
    await sut.replaceAll({ ...input, ...createEmbedInput(), posts: [] });
    const withdrawal = await sut.replaceAll({ ...input, posts: [] });
    const archivedMedia = await database.select().from(media).orderBy(media.id);
    const archivedAffiliates = await database
      .select()
      .from(affiliates)
      .orderBy(affiliates.id);

    const repeated = await sut.replaceAll({ ...input, posts: [] });

    expect(withdrawal).toMatchObject({
      mediaArchivedCount: 2,
      affiliateArchivedCount: 5,
    });
    expect(repeated).toMatchObject({
      mediaArchivedCount: 0,
      affiliateArchivedCount: 0,
    });
    expect(archivedMedia).toHaveLength(2);
    expect(archivedAffiliates).toHaveLength(5);
    expect(archivedMedia.every((row) => row.archivedAt instanceof Date)).toBe(
      true
    );
    expect(
      archivedAffiliates.every((row) => row.archivedAt instanceof Date)
    ).toBe(true);
    expect(await database.select().from(media).orderBy(media.id)).toEqual(
      archivedMedia
    );
    expect(
      await database.select().from(affiliates).orderBy(affiliates.id)
    ).toEqual(archivedAffiliates);
  });

  it('restores archived embeds when they return to the bundle', async () => {
    const database = getTestDb();
    const sut = new DrizzleContentImportRepository(database);
    const embeds = createEmbedInput();
    await sut.replaceAll({ ...input, ...embeds, posts: [] });
    await sut.replaceAll({ ...input, posts: [] });

    const result = await sut.replaceAll({ ...input, ...embeds, posts: [] });

    expect(result).toMatchObject({
      mediaUpsertedCount: 2,
      mediaArchivedCount: 0,
      affiliateUpsertedCount: 5,
      affiliateArchivedCount: 0,
    });
    expect(
      await database
        .select({ id: media.id })
        .from(media)
        .where(isNull(media.archivedAt))
        .orderBy(media.id)
    ).toEqual([
      { id: '550e8400-e29b-41d4-a716-446655440101' },
      { id: '550e8400-e29b-41d4-a716-446655440102' },
    ]);
    expect(
      await database
        .select({ id: affiliates.id })
        .from(affiliates)
        .where(isNull(affiliates.archivedAt))
        .orderBy(affiliates.id)
    ).toEqual([
      { id: '550e8400-e29b-41d4-a716-446655440201' },
      { id: '550e8400-e29b-41d4-a716-446655440202' },
      { id: '550e8400-e29b-41d4-a716-446655440203' },
      { id: '550e8400-e29b-41d4-a716-446655440204' },
      { id: '550e8400-e29b-41d4-a716-446655440205' },
    ]);
  });

  it('serializes concurrent imports so the later lock holder determines the active bundle', async () => {
    const database = getTestDb();
    const databaseUrl = process.env.DATABASE_URL;
    assert(databaseUrl);
    const firstConnection = postgres(databaseUrl, { max: 1 });
    const secondConnection = postgres(databaseUrl, { max: 1 });
    const firstRepository = new DrizzleContentImportRepository(
      drizzle(firstConnection, { schema })
    );
    const secondRepository = new DrizzleContentImportRepository(
      drizzle(secondConnection, { schema })
    );
    const embeds = createEmbedInput();

    try {
      const [firstSession] = await firstConnection<
        { pid: number }[]
      >`SELECT pg_backend_pid() AS pid`;
      const [secondSession] = await secondConnection<
        { pid: number }[]
      >`SELECT pg_backend_pid() AS pid`;
      const imports = await database.transaction(async (gate) => {
        // Pause the first import at its post write while it holds the advisory lock.
        await gate.execute(sql`LOCK TABLE "Post" IN SHARE MODE`);
        const first = Promise.allSettled([
          firstRepository.replaceAll({
            ...input,
            posts: [createPost()],
            media: embeds.media.slice(0, 1),
            affiliates: embeds.affiliates.slice(0, 1),
          }),
        ]);
        await vi.waitFor(
          async () => {
            const locks = await gate.execute(sql`
            SELECT granted FROM pg_locks
            WHERE locktype = 'advisory' AND pid = ${firstSession.pid}
          `);
            expect([...locks]).toEqual([{ granted: true }]);
          },
          { timeout: 5_000 }
        );

        const second = Promise.allSettled([
          secondRepository.replaceAll({
            ...input,
            commitSha: 'b'.repeat(40),
            posts: [
              createPost({
                id: PostId.create('550e8400-e29b-41d4-a716-446655440002'),
              }),
            ],
            media: embeds.media.slice(1),
            affiliates: embeds.affiliates.slice(1, 2),
          }),
        ]);
        await vi.waitFor(
          async () => {
            const locks = await gate.execute(sql`
            SELECT granted FROM pg_locks
            WHERE locktype = 'advisory' AND pid = ${secondSession.pid}
          `);
            expect([...locks]).toEqual([{ granted: false }]);
          },
          { timeout: 5_000 }
        );

        return [first, second];
      });

      const [[first], [second]] = await Promise.all(imports);
      expect(first).toMatchObject({
        status: 'fulfilled',
        value: {
          unpublishedCount: 0,
          mediaArchivedCount: 0,
          affiliateArchivedCount: 0,
        },
      });
      expect(second).toMatchObject({
        status: 'fulfilled',
        value: {
          unpublishedCount: 1,
          mediaArchivedCount: 1,
          affiliateArchivedCount: 1,
        },
      });
      expect(
        await database
          .select({ id: posts.uuid })
          .from(posts)
          .where(eq(posts.status, 'PUBLISHED'))
      ).toEqual([{ id: '550e8400-e29b-41d4-a716-446655440002' }]);
      expect(
        await database
          .select({ id: media.id })
          .from(media)
          .where(isNull(media.archivedAt))
      ).toEqual([{ id: '550e8400-e29b-41d4-a716-446655440102' }]);
      expect(
        await database
          .select({ id: affiliates.id })
          .from(affiliates)
          .where(isNull(affiliates.archivedAt))
      ).toEqual([{ id: '550e8400-e29b-41d4-a716-446655440202' }]);
      expect(
        await database
          .select({
            commitSha: contentImports.commitSha,
            unpublishedCount: contentImports.unpublishedCount,
          })
          .from(contentImports)
          .orderBy(contentImports.commitSha)
      ).toEqual([
        {
          commitSha: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
          unpublishedCount: 0,
        },
        {
          commitSha: 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
          unpublishedCount: 1,
        },
      ]);
    } finally {
      await Promise.all([firstConnection.end(), secondConnection.end()]);
    }
  });
});
