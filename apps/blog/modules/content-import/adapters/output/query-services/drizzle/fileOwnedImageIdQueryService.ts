import { eq, sql } from 'drizzle-orm';
import type { DrizzleClient } from '../../../../../../infrastructure/drizzle/client';
import {
  affiliates,
  media,
  posts,
} from '../../../../../../infrastructure/drizzle/schema';
import type { FileOwnedImageIdSource } from '../../../../../post/use-cases';
import { RepositoryError } from '../../../shared/errors';

export class DrizzleFileOwnedImageIdQueryService
  implements FileOwnedImageIdSource
{
  constructor(private readonly db: DrizzleClient) {}

  async fetchFileOwnedImageIds(): Promise<string[]> {
    try {
      const rows = await this.db
        .select({ id: posts.uuid })
        .from(posts)
        .where(eq(posts.source, 'MARKDOWN'))
        .union(
          this.db
            .select({ id: sql<string>`cast(${media.id} as text)` })
            .from(media)
        )
        .union(
          this.db
            .select({ id: sql<string>`cast(${affiliates.id} as text)` })
            .from(affiliates)
        );

      return rows.map(({ id }) => id);
    } catch (error) {
      throw new RepositoryError('Failed to fetch file-owned image IDs', error);
    }
  }
}
