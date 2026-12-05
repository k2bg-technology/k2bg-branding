import type {
  Affiliate,
  AffiliateId,
  AffiliateRepository,
} from '../../../../domain';
import type { DrizzleAffiliateRepository } from '../drizzle/affiliateRepository';

export class FallbackAffiliateRepository implements AffiliateRepository {
  constructor(
    private readonly primary: Pick<DrizzleAffiliateRepository, 'lookupByIds'>,
    private readonly fallback: AffiliateRepository
  ) {}

  async findById(id: AffiliateId): Promise<Affiliate | null> {
    const { active, archivedIds } = await this.primary.lookupByIds([id]);
    const value = id.getValue();
    const affiliate = active.get(value);
    if (affiliate) return affiliate;
    if (archivedIds.has(value)) return null;
    return this.fallback.findById(id);
  }

  async findByIds(
    ids: readonly AffiliateId[]
  ): Promise<Map<string, Affiliate>> {
    const { active, archivedIds } = await this.primary.lookupByIds(ids);
    const absentIds = ids.filter((id) => {
      const value = id.getValue();
      return !active.has(value) && !archivedIds.has(value);
    });

    if (absentIds.length === 0) return active;

    const fallbackResults = await this.fallback.findByIds(absentIds);
    const result = new Map(active);
    for (const id of absentIds) {
      const value = id.getValue();
      const affiliate = fallbackResults.get(value);
      if (affiliate) result.set(value, affiliate);
    }
    return result;
  }
}
