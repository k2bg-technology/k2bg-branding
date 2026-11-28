import { and, eq, inArray, ne, notInArray } from 'drizzle-orm';
import type { DrizzleClient } from '../../../../../../infrastructure/drizzle/client';
import {
  authors,
  contentImports,
  posts,
} from '../../../../../../infrastructure/drizzle/schema';
import type {
  ImportPostsInput,
  ImportPostsResult,
  MarkdownPostImportRepository,
} from '../../../../use-cases/sync/import-posts-from-bundle';
import { RepositoryError } from '../../../shared';
import { UNKNOWN_AUTHOR_NAME } from '../../../shared/constants';
import { toPersistence } from './mapper';

export class DrizzleMarkdownPostImportRepository
  implements MarkdownPostImportRepository
{
  constructor(private readonly db: DrizzleClient) {}
  async replaceAll(input: ImportPostsInput): Promise<ImportPostsResult> {
    try {
      return await this.db.transaction(async (tx) => {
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
        const suppliedAuthorIds = new Set(
          input.authors.map((author) => author.id)
        );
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
        const publishedIds = input.posts.map((post) => post.id.getValue());
        const takenOverRows =
          publishedIds.length > 0
            ? await tx
                .select({ uuid: posts.uuid })
                .from(posts)
                .where(
                  and(
                    inArray(posts.uuid, publishedIds),
                    eq(posts.locale, input.locale),
                    eq(posts.source, 'NOTION')
                  )
                )
            : [];
        for (const post of input.posts) {
          const row = {
            ...toPersistence(post),
            source: 'MARKDOWN' as const,
            locale: input.locale,
          };
          const { uuid, locale, ...values } = row;
          await tx
            .insert(posts)
            .values({ uuid, locale, ...values })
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
              eq(posts.locale, input.locale),
              ne(posts.status, 'ARCHIVED'),
              publishedIds.length > 0
                ? notInArray(posts.uuid, publishedIds)
                : undefined
            )
          )
          .returning({ uuid: posts.uuid });
        const result = {
          upsertedCount: input.posts.length,
          unpublishedCount: unpublished.length,
          takenOverPostIds: takenOverRows.map((row) => row.uuid),
        };
        await tx.insert(contentImports).values({
          commitSha: input.commitSha,
          formatVersion: input.formatVersion,
          upsertedCount: result.upsertedCount,
          unpublishedCount: result.unpublishedCount,
        });
        return result;
      });
    } catch (error) {
      throw new RepositoryError('Failed to import Markdown posts', error);
    }
  }
}
