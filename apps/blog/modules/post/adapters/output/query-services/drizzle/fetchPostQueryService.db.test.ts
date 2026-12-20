import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  authors,
  posts,
} from '../../../../../../infrastructure/drizzle/schema';
import { PostId, PostStatus, Slug } from '../../../../domain';
import { createPost } from '../../../../use-cases/shared/testing/factories';
import {
  createDrizzleAuthorRow,
  type DrizzlePostRowWithAuthor,
} from '../../../shared';
import {
  getTestDb,
  truncateAllTables,
} from '../../../shared/testing/testDatabase';
import { toPersistence } from '../../repositories/drizzle/mapper';
import { DrizzleFetchPostQueryService } from './fetchPostQueryService';

async function seedAuthorAndPost(
  options: {
    author?: Parameters<typeof createDrizzleAuthorRow>[0];
    postOverrides?: Parameters<typeof createPost>[0];
  } = {}
) {
  const db = getTestDb();
  const author = createDrizzleAuthorRow(options.author);
  await db.insert(authors).values({
    uuid: author.uuid,
    name: author.name,
    avatarUrl: author.avatarUrl,
    updatedAt: author.updatedAt,
  });

  const post = createPost(options.postOverrides);
  await db.insert(posts).values(toPersistence(post));
  return { postUuid: post.id.getValue(), authorUuid: author.uuid };
}

describe('DrizzleFetchPostQueryService', () => {
  beforeAll(async () => {
    await truncateAllTables();
  });

  afterEach(async () => {
    await truncateAllTables();
  });

  it('returns the post and author when the post exists', async () => {
    const { postUuid, authorUuid } = await seedAuthorAndPost();
    const sut = new DrizzleFetchPostQueryService(getTestDb());

    const result = await sut.fetchPost(PostId.create(postUuid), 'ja');

    expect(result).not.toBeNull();
    expect(result?.post.id.getValue()).toBe(postUuid);
    expect(result?.author).toEqual({
      id: authorUuid,
      name: 'Test Author',
      avatarUrl: 'https://example.com/avatar.jpg',
    });
  });

  it('returns null when the post does not exist', async () => {
    const sut = new DrizzleFetchPostQueryService(getTestDb());

    const result = await sut.fetchPost(
      PostId.create('00000000-0000-4000-a000-000000000003'),
      'ja'
    );

    expect(result).toBeNull();
  });

  it('returns the post with author.avatarUrl null when the author has none', async () => {
    const { postUuid } = await seedAuthorAndPost({
      author: { avatarUrl: null } satisfies Partial<
        DrizzlePostRowWithAuthor['author']
      >,
    });
    const sut = new DrizzleFetchPostQueryService(getTestDb());

    const result = await sut.fetchPost(PostId.create(postUuid), 'ja');

    expect(result?.author?.avatarUrl).toBeNull();
  });

  it("returns the requested locale's post and the other published locale as a translation", async () => {
    const { postUuid } = await seedAuthorAndPost();
    await getTestDb()
      .insert(posts)
      .values(
        toPersistence(
          createPost({ locale: 'en', slug: Slug.create('english-slug') })
        )
      );
    const sut = new DrizzleFetchPostQueryService(getTestDb());

    const result = await sut.fetchPost(PostId.create(postUuid), 'ja');

    expect(result?.post.locale).toBe('ja');
    expect(result?.post.slug.getValue()).toBe('test-post');
    expect(result?.translations).toEqual([
      { locale: 'en', slug: 'english-slug' },
    ]);
  });

  it('returns null when the post is published only in another locale', async () => {
    const { postUuid } = await seedAuthorAndPost({
      postOverrides: { locale: 'en', slug: Slug.create('english-slug') },
    });
    const sut = new DrizzleFetchPostQueryService(getTestDb());

    const result = await sut.fetchPost(PostId.create(postUuid), 'ja');

    expect(result).toBeNull();
  });

  it('leaves an unpublished locale out of translations', async () => {
    const { postUuid } = await seedAuthorAndPost();
    await getTestDb()
      .insert(posts)
      .values(
        toPersistence(
          createPost({
            locale: 'en',
            slug: Slug.create('english-slug'),
            status: PostStatus.ARCHIVED,
          })
        )
      );
    const sut = new DrizzleFetchPostQueryService(getTestDb());

    const result = await sut.fetchPost(PostId.create(postUuid), 'ja');

    expect(result?.translations).toEqual([]);
  });
});
