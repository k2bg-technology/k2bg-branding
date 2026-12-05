import { and, eq, isNull, notInArray, sql } from 'drizzle-orm';
import type { DrizzleTransaction } from '../../../../../../infrastructure/drizzle/client';
import { media } from '../../../../../../infrastructure/drizzle/schema';
import type { Media } from '../../../../domain';
import { toPersistence } from './mapper';

interface ReplaceMediaResult {
  mediaUpsertedCount: number;
  mediaArchivedCount: number;
}

export async function replaceMarkdownMedia(
  transaction: DrizzleTransaction,
  items: readonly Media[]
): Promise<ReplaceMediaResult> {
  const now = new Date();
  const rows = items.map((item) => toPersistence(item, now));

  if (rows.length > 0) {
    await transaction
      .insert(media)
      .values(rows)
      .onConflictDoUpdate({
        target: media.id,
        set: {
          source: 'MARKDOWN',
          type: sql`excluded.type`,
          name: sql`excluded.name`,
          sourceFile: sql`excluded.source_file`,
          sourceUrl: sql`excluded.source_url`,
          targetUrl: sql`excluded.target_url`,
          extension: sql`excluded.extension`,
          width: sql`excluded.width`,
          height: sql`excluded.height`,
          archivedAt: null,
          updatedAt: now,
        },
      });
  }

  const archived = await transaction
    .update(media)
    .set({ archivedAt: now, updatedAt: now })
    .where(
      and(
        eq(media.source, 'MARKDOWN'),
        isNull(media.archivedAt),
        rows.length > 0
          ? notInArray(
              media.id,
              rows.map((row) => row.id)
            )
          : undefined
      )
    )
    .returning({ id: media.id });

  return {
    mediaUpsertedCount: rows.length,
    mediaArchivedCount: archived.length,
  };
}
