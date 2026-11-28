import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  authors,
  contentImports,
  posts,
} from '../../../../../../infrastructure/drizzle/schema';
import { AuthorId, PostId, Slug, Title } from '../../../../domain';
import { createPost } from '../../../../use-cases/shared/testing/factories';
import { RepositoryError } from '../../../shared';
import {
  getTestDb,
  truncateAllTables,
} from '../../../shared/testing/testDatabase';
import { DrizzleMarkdownPostImportRepository } from './markdownPostImportRepository';
import { DrizzlePostBatchRepository } from './postBatchRepository';

const commitSha = 'a'.repeat(40);
const input = { commitSha, formatVersion: 1, locale: 'ja', authors: [] };

async function seedNotionAndMarkdownRows(
  repository: DrizzleMarkdownPostImportRepository
) {
  const notion = createPost({
    id: PostId.create('550e8400-e29b-41d4-a716-446655440001'),
  });
  await new DrizzlePostBatchRepository(getTestDb()).upsertAll([notion], []);
  const markdown = createPost();
  await repository.replaceAll({ ...input, posts: [markdown] });
  await repository.replaceAll({ ...input, locale: 'en', posts: [markdown] });
}

describe('DrizzleMarkdownPostImportRepository', () => {
  beforeAll(truncateAllTables);
  afterEach(truncateAllTables);

  it('imports an authorless post with a placeholder and records the successful import', async () => {
    const post = createPost({
      authorId: AuthorId.create('00000000-0000-4000-a000-000000000000'),
    });
    const sut = new DrizzleMarkdownPostImportRepository(getTestDb());

    const result = await sut.replaceAll({ ...input, posts: [post] });

    expect(result).toEqual({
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
    const sut = new DrizzleMarkdownPostImportRepository(getTestDb());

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
    const sut = new DrizzleMarkdownPostImportRepository(getTestDb());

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
      const sut = new DrizzleMarkdownPostImportRepository(getTestDb());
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
    const sut = new DrizzleMarkdownPostImportRepository(getTestDb());
    await sut.replaceAll({ ...input, posts: [createPost()] });
    await sut.replaceAll({ ...input, posts: [] });
    const archivedRows = await getTestDb().select().from(posts);

    const result = await sut.replaceAll({ ...input, posts: [] });

    expect(result.unpublishedCount).toBe(0);
    expect(await getTestDb().select().from(posts)).toEqual(archivedRows);
  });

  it('restores an archived post to published when it returns to the bundle', async () => {
    const sut = new DrizzleMarkdownPostImportRepository(getTestDb());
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
    const sut = new DrizzleMarkdownPostImportRepository(getTestDb());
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

  it('rolls back post, author, archive, and audit changes when an audit write fails', async () => {
    const sut = new DrizzleMarkdownPostImportRepository(getTestDb());
    await sut.replaceAll({ ...input, posts: [createPost()] });
    const beforePosts = await getTestDb().select().from(posts);
    const beforeAuthors = await getTestDb().select().from(authors);
    const beforeImports = await getTestDb().select().from(contentImports);

    await expect(
      sut.replaceAll({
        ...input,
        formatVersion: 1.5,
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
    expect(await getTestDb().select().from(contentImports)).toEqual(
      beforeImports
    );
  });
});
