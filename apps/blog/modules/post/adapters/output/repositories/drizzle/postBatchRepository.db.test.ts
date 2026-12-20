import { count, eq } from 'drizzle-orm';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  authors,
  posts,
} from '../../../../../../infrastructure/drizzle/schema';
import { DrizzleContentImportRepository } from '../../../../../content-import/adapters/output/repositories/drizzle/contentImportRepository';
import { AuthorId, Title } from '../../../../domain';
import {
  createAuthorRecord,
  createPost,
  createPosts,
} from '../../../../use-cases/shared/testing/factories';
import {
  getTestDb,
  truncateAllTables,
} from '../../../shared/testing/testDatabase';
import { DrizzlePostBatchRepository } from './postBatchRepository';

describe('DrizzlePostBatchRepository', () => {
  beforeAll(async () => {
    await truncateAllTables();
  });

  afterEach(async () => {
    await truncateAllTables();
  });

  describe('upsertAll', () => {
    it('does nothing when posts array is empty', async () => {
      const sut = new DrizzlePostBatchRepository(getTestDb());

      await sut.upsertAll([], []);

      const [postCount] = await getTestDb()
        .select({ value: count() })
        .from(posts);
      const [authorCount] = await getTestDb()
        .select({ value: count() })
        .from(authors);
      expect(postCount.value).toBe(0);
      expect(authorCount.value).toBe(0);
    });

    it('inserts every post and creates a stand-in author when the UUID is new', async () => {
      const sut = new DrizzlePostBatchRepository(getTestDb());
      const newPosts = createPosts(3);

      await sut.upsertAll(newPosts, []);

      const storedPosts = await getTestDb().select().from(posts);
      const storedAuthors = await getTestDb().select().from(authors);
      expect(storedPosts).toHaveLength(3);
      expect(storedAuthors).toHaveLength(1);
      expect(storedAuthors[0]).toMatchObject({
        uuid: newPosts[0].authorId.getValue(),
        name: 'Unknown Author',
      });
    });

    it('updates posts that already exist by uuid without duplicating the author row', async () => {
      const sut = new DrizzlePostBatchRepository(getTestDb());
      const original = createPost();
      await sut.upsertAll([original], []);

      const revisedTitle = 'Revised in Batch';
      const revised = createPost({ title: Title.create(revisedTitle) });
      await sut.upsertAll([revised], []);

      const [storedPost] = await getTestDb()
        .select()
        .from(posts)
        .where(eq(posts.uuid, original.id.getValue()));
      const storedAuthors = await getTestDb().select().from(authors);
      expect(storedPost.title).toBe(revisedTitle);
      expect(storedAuthors).toHaveLength(1);
    });

    it('preserves a pre-existing author name when no author record is provided', async () => {
      const db = getTestDb();
      const realName = 'Real Person';
      const post = createPost();
      await db.insert(authors).values({
        uuid: post.authorId.getValue(),
        name: realName,
        updatedAt: new Date('2024-01-15T00:00:00.000Z'),
      });

      const sut = new DrizzlePostBatchRepository(db);
      await sut.upsertAll([post], []);

      const [storedAuthor] = await db
        .select()
        .from(authors)
        .where(eq(authors.uuid, post.authorId.getValue()));
      expect(storedAuthor.name).toBe(realName);
    });

    it('does not insert a stand-in author when updating an existing post with a changed authorId', async () => {
      const sut = new DrizzlePostBatchRepository(getTestDb());
      const original = createPost();
      await sut.upsertAll([original], []);

      const changedAuthorId = AuthorId.create(
        '770e8400-e29b-41d4-a716-446655440000'
      );
      const revised = createPost({ authorId: changedAuthorId });
      await sut.upsertAll([revised], []);

      const storedAuthors = await getTestDb().select().from(authors);
      expect(storedAuthors).toHaveLength(1);
      expect(storedAuthors[0].uuid).toBe(original.authorId.getValue());
    });

    it('inserts an author row with name and avatarUrl from the record', async () => {
      const sut = new DrizzlePostBatchRepository(getTestDb());
      const post = createPost();
      const record = createAuthorRecord({ id: post.authorId.getValue() });

      await sut.upsertAll([post], [record]);

      const [storedAuthor] = await getTestDb()
        .select()
        .from(authors)
        .where(eq(authors.uuid, record.id));
      expect(storedAuthor).toMatchObject({
        uuid: record.id,
        name: record.name,
        avatarUrl: record.avatarUrl,
      });
    });

    it('updates an existing author name and avatarUrl on conflict', async () => {
      const db = getTestDb();
      const post = createPost();
      await db.insert(authors).values({
        uuid: post.authorId.getValue(),
        name: 'Unknown Author',
        avatarUrl: null,
        updatedAt: new Date('2024-01-15T00:00:00.000Z'),
      });
      const record = createAuthorRecord({
        id: post.authorId.getValue(),
        name: 'Real Person',
        avatarUrl: 'https://example.com/new-avatar.jpg',
      });

      const sut = new DrizzlePostBatchRepository(db);
      await sut.upsertAll([post], [record]);

      const [storedAuthor] = await db
        .select()
        .from(authors)
        .where(eq(authors.uuid, record.id));
      expect(storedAuthor).toMatchObject({
        name: 'Real Person',
        avatarUrl: 'https://example.com/new-avatar.jpg',
      });
    });

    it('overwrites avatarUrl with null when the record has no avatar', async () => {
      const db = getTestDb();
      const post = createPost();
      await db.insert(authors).values({
        uuid: post.authorId.getValue(),
        name: 'Real Person',
        avatarUrl: 'https://example.com/old-avatar.jpg',
        updatedAt: new Date('2024-01-15T00:00:00.000Z'),
      });
      const record = createAuthorRecord({
        id: post.authorId.getValue(),
        avatarUrl: null,
      });

      const sut = new DrizzlePostBatchRepository(db);
      await sut.upsertAll([post], [record]);

      const [storedAuthor] = await db
        .select()
        .from(authors)
        .where(eq(authors.uuid, record.id));
      expect(storedAuthor.avatarUrl).toBeNull();
    });

    it('imports the Japanese Notion row when only the English row is Markdown-owned', async () => {
      const original = createPost();
      await new DrizzleContentImportRepository(getTestDb()).replaceAll({
        commitSha: 'a'.repeat(40),
        formatVersion: 1,
        media: [],
        affiliates: [],
        locales: ['en'],
        authors: [],
        posts: [
          createPost({
            locale: 'en',
            title: Title.create('English file title'),
          }),
        ],
      });
      const sut = new DrizzlePostBatchRepository(getTestDb());

      const result = await sut.upsertAll([original], []);

      expect(result.skippedPostIds).toEqual([]);
      expect(
        await getTestDb().select().from(posts).orderBy(posts.locale)
      ).toEqual([
        expect.objectContaining({
          uuid: original.id.getValue(),
          locale: 'en',
          source: 'MARKDOWN',
          title: 'English file title',
        }),
        expect.objectContaining({
          uuid: original.id.getValue(),
          locale: 'ja',
          source: 'NOTION',
          title: 'Test Post Title',
          status: 'PUBLISHED',
        }),
      ]);
    });

    it('keeps Markdown-owned posts and skips authors used only by the skipped Notion posts', async () => {
      await new DrizzleContentImportRepository(getTestDb()).replaceAll({
        commitSha: 'a'.repeat(40),
        formatVersion: 1,
        media: [],
        affiliates: [],
        locales: ['ja'],
        authors: [],
        posts: [createPost({ title: Title.create('File title') })],
      });
      const sut = new DrizzlePostBatchRepository(getTestDb());

      const result = await sut.upsertAll(
        [createPost()],
        [
          {
            id: createPost().authorId.getValue(),
            name: 'Notion author',
            avatarUrl: null,
          },
        ]
      );

      expect(result.skippedPostIds).toEqual([
        '550e8400-e29b-41d4-a716-446655440000',
      ]);
      expect(await getTestDb().select().from(posts)).toEqual([
        expect.objectContaining({ source: 'MARKDOWN', title: 'File title' }),
      ]);
      expect(await getTestDb().select().from(authors)).toEqual([
        expect.objectContaining({ name: 'Unknown Author' }),
      ]);
    });
  });
});
