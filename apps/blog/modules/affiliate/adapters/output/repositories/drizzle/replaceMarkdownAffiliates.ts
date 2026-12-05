import { and, eq, isNull, notInArray, sql } from 'drizzle-orm';
import type { DrizzleTransaction } from '../../../../../../infrastructure/drizzle/client';
import { affiliates } from '../../../../../../infrastructure/drizzle/schema';
import type { Affiliate } from '../../../../domain';
import { toPersistence } from './mapper';

interface ReplaceAffiliatesResult {
  affiliateUpsertedCount: number;
  affiliateArchivedCount: number;
}

export async function replaceMarkdownAffiliates(
  transaction: DrizzleTransaction,
  items: readonly Affiliate[]
): Promise<ReplaceAffiliatesResult> {
  const now = new Date();
  const rows = items.map((item) => toPersistence(item, now));

  if (rows.length > 0) {
    await transaction
      .insert(affiliates)
      .values(rows)
      .onConflictDoUpdate({
        target: affiliates.id,
        set: {
          source: 'MARKDOWN',
          type: sql`excluded.type`,
          name: sql`excluded.name`,
          targetUrl: sql`excluded.target_url`,
          provider: sql`excluded.provider`,
          providerColor: sql`excluded.provider_color`,
          imageProvider: sql`excluded.image_provider`,
          imageSourceUrl: sql`excluded.image_source_url`,
          imageWidth: sql`excluded.image_width`,
          imageHeight: sql`excluded.image_height`,
          subProviderIds: sql`excluded.sub_provider_ids`,
          archivedAt: null,
          updatedAt: now,
        },
      });
  }

  const archived = await transaction
    .update(affiliates)
    .set({ archivedAt: now, updatedAt: now })
    .where(
      and(
        eq(affiliates.source, 'MARKDOWN'),
        isNull(affiliates.archivedAt),
        rows.length > 0
          ? notInArray(
              affiliates.id,
              rows.map((row) => row.id)
            )
          : undefined
      )
    )
    .returning({ id: affiliates.id });

  return {
    affiliateUpsertedCount: rows.length,
    affiliateArchivedCount: archived.length,
  };
}
