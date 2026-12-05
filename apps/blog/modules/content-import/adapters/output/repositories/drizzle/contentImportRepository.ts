import { sql } from 'drizzle-orm';
import type { DrizzleClient } from '../../../../../../infrastructure/drizzle/client';
import { contentImports } from '../../../../../../infrastructure/drizzle/schema';
import { replaceMarkdownAffiliates } from '../../../../../affiliate/adapters/output/repositories/drizzle/replaceMarkdownAffiliates';
import { replaceMarkdownMedia } from '../../../../../media/adapters/output/repositories/drizzle/replaceMarkdownMedia';
import { replaceMarkdownPosts } from '../../../../../post/adapters/output/repositories/drizzle/replaceMarkdownPosts';
import { RepositoryError } from '../../../../../post/adapters/shared';
import type {
  ContentImportInput,
  ContentImportRepository,
  ContentImportResult,
} from '../../../../use-cases/import-content-bundle/contentImportRepository';
import { ImportBusyError } from '../../../../use-cases/shared/errors';

const CONTENT_IMPORT_LOCK_KEY = BigInt(613_566_001);

export class DrizzleContentImportRepository implements ContentImportRepository {
  constructor(private readonly database: DrizzleClient) {}

  async replaceAll(input: ContentImportInput): Promise<ContentImportResult> {
    try {
      return await this.database.transaction(async (transaction) => {
        await transaction.execute(sql`SET LOCAL statement_timeout = '10s'`);
        const [lock] = await transaction.execute<{ isAcquired: boolean }>(
          sql`SELECT pg_try_advisory_xact_lock(${CONTENT_IMPORT_LOCK_KEY}::bigint) AS "isAcquired"`
        );
        if (!lock.isAcquired) {
          throw new ImportBusyError();
        }
        const posts = await replaceMarkdownPosts(transaction, input);
        const media = await replaceMarkdownMedia(transaction, input.media);
        const affiliates = await replaceMarkdownAffiliates(
          transaction,
          input.affiliates
        );
        await transaction.insert(contentImports).values({
          commitSha: input.commitSha,
          formatVersion: input.formatVersion,
          upsertedCount: posts.upsertedCount,
          unpublishedCount: posts.unpublishedCount,
        });
        return { ...posts, ...media, ...affiliates };
      });
    } catch (error) {
      if (error instanceof ImportBusyError) {
        throw error;
      }
      throw new RepositoryError('Failed to import content bundle', error);
    }
  }
}
