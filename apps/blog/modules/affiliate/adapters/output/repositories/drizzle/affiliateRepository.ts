import { inArray } from 'drizzle-orm';
import type { DrizzleClient } from '../../../../../../infrastructure/drizzle/client';
import { affiliates } from '../../../../../../infrastructure/drizzle/schema';
import type { Affiliate, AffiliateId } from '../../../../domain';
import { RepositoryError } from '../../../shared';
import { toDomain } from './mapper';

export interface AffiliateLookup {
  active: Map<string, Affiliate>;
  archivedIds: Set<string>;
}

export class DrizzleAffiliateRepository {
  constructor(private readonly database: DrizzleClient) {}

  async lookupByIds(ids: readonly AffiliateId[]): Promise<AffiliateLookup> {
    const active = new Map<string, Affiliate>();
    const archivedIds = new Set<string>();
    if (ids.length === 0) return { active, archivedIds };

    try {
      const rows = await this.database
        .select()
        .from(affiliates)
        .where(
          inArray(
            affiliates.id,
            ids.map((id) => id.getValue())
          )
        );
      for (const row of rows) {
        if (row.archivedAt === null) {
          active.set(row.id, toDomain(row));
        } else {
          archivedIds.add(row.id);
        }
      }
      return { active, archivedIds };
    } catch (error) {
      if (error instanceof RepositoryError) throw error;
      throw new RepositoryError('Failed to look up affiliates', error);
    }
  }
}
