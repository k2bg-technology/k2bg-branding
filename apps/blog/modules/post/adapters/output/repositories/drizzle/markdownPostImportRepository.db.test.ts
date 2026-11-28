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

async function selectPostKeys() {
  const rows = await getTestDb().select().from(posts);
  return rows.map((row) => `${row.uuid}/${row.locale}`).sort();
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
      deletedCount: 0,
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
        deletedCount: 0,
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

  it('deletes Markdown rows outside the published set and keeps Notion rows and other locales', async () => {
    const repository = new DrizzleMarkdownPostImportRepository(getTestDb());
    await seedNotionAndMarkdownRows(repository);
    const incoming = createPost({
      id: PostId.create('550e8400-e29b-41d4-a716-446655440002'),
    });
    const sut = repository;

    const result = await sut.replaceAll({ ...input, posts: [incoming] });

    expect(result.deletedCount).toBe(1);
    expect(await selectPostKeys()).toEqual([
      '550e8400-e29b-41d4-a716-446655440000/en',
      '550e8400-e29b-41d4-a716-446655440001/ja',
      '550e8400-e29b-41d4-a716-446655440002/ja',
    ]);
  });

  it('deletes only Markdown rows of the locale when the published set is empty', async () => {
    const repository = new DrizzleMarkdownPostImportRepository(getTestDb());
    await seedNotionAndMarkdownRows(repository);
    const sut = repository;

    const result = await sut.replaceAll({ ...input, posts: [] });

    expect(result.deletedCount).toBe(1);
    expect(await selectPostKeys()).toEqual([
      '550e8400-e29b-41d4-a716-446655440000/en',
      '550e8400-e29b-41d4-a716-446655440001/ja',
    ]);
  });

  it('rolls back post, author, deletion, and audit changes when an audit write fails', async () => {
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
