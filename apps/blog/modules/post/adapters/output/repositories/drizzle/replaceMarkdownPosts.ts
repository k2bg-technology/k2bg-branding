import { and, eq, inArray, ne, notInArray } from 'drizzle-orm';
import type { DrizzleTransaction } from '../../../../../../infrastructure/drizzle/client';
import {
  authors,
  posts,
} from '../../../../../../infrastructure/drizzle/schema';
import type { Locale } from '../../../../../shared/locale';
import type { Post } from '../../../../domain';
import type { AuthorRecord } from '../../../../use-cases';
import { UNKNOWN_AUTHOR_NAME } from '../../../shared/constants';
import { toPersistence } from './mapper';

interface ReplacePostsInput {
  locales: readonly Locale[];
  posts: Post[];
  authors: AuthorRecord[];
}

interface ReplacePostsResult {
  upsertedCount: number;
  unpublishedCount: number;
  takenOverPostIds: string[];
}

export async function replaceMarkdownPosts(
  tx: DrizzleTransaction,
  input: ReplacePostsInput
): Promise<ReplacePostsResult> {
  const now = new Date();
  for (const author of input.authors) {
    const values = {
      name: author.name,
      avatarUrl: author.avatarUrl,
      updatedAt: now,
    };
    await tx
      .insert(authors)
      .values({ uuid: author.id, ...values })
      .onConflictDoUpdate({ target: authors.uuid, set: values });
  }
  const suppliedAuthorIds = new Set(input.authors.map((author) => author.id));
  const authorIds = new Set(
    input.posts.map((post) => post.authorId.getValue())
  );
  for (const authorId of Array.from(authorIds)) {
    if (!suppliedAuthorIds.has(authorId)) {
      await tx
        .insert(authors)
        .values({
          uuid: authorId,
          name: UNKNOWN_AUTHOR_NAME,
          updatedAt: now,
        })
        .onConflictDoNothing({ target: authors.uuid });
    }
  }
  const results: ReplacePostsResult[] = [];
  for (const locale of input.locales) {
    const localePosts = input.posts.filter((post) => post.locale === locale);
    const publishedIds = localePosts.map((post) => post.id.getValue());
    const takenOverRows =
      publishedIds.length > 0
        ? await tx
            .select({ uuid: posts.uuid })
            .from(posts)
            .where(
              and(
                inArray(posts.uuid, publishedIds),
                eq(posts.locale, locale),
                eq(posts.source, 'NOTION')
              )
            )
        : [];
    for (const post of localePosts) {
      const row = { ...toPersistence(post), source: 'MARKDOWN' as const };
      const { uuid, locale: rowLocale, ...values } = row;
      await tx
        .insert(posts)
        .values({ uuid, locale: rowLocale, ...values })
        .onConflictDoUpdate({
          target: [posts.uuid, posts.locale],
          set: values,
        });
    }
    const unpublished = await tx
      .update(posts)
      .set({ status: 'ARCHIVED', updatedAt: now })
      .where(
        and(
          eq(posts.source, 'MARKDOWN'),
          eq(posts.locale, locale),
          ne(posts.status, 'ARCHIVED'),
          publishedIds.length > 0
            ? notInArray(posts.uuid, publishedIds)
            : undefined
        )
      )
      .returning({ uuid: posts.uuid });
    results.push({
      upsertedCount: localePosts.length,
      unpublishedCount: unpublished.length,
      takenOverPostIds: takenOverRows.map((row) => row.uuid),
    });
  }
  return {
    upsertedCount: results.reduce(
      (sum, result) => sum + result.upsertedCount,
      0
    ),
    unpublishedCount: results.reduce(
      (sum, result) => sum + result.unpublishedCount,
      0
    ),
    takenOverPostIds: results.flatMap((result) => result.takenOverPostIds),
  };
}
