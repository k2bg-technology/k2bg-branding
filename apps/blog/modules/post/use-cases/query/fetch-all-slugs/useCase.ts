import type { Locale } from '../../../../shared/locale';
import type { SlugOutput, SortOrder } from '../../shared';
import type { FetchAllSlugsQueryService } from './queryService';

export interface FetchAllSlugsInput {
  locale: Locale;
  orderBy?: SortOrder;
}

export interface FetchAllSlugsOutput {
  slugs: SlugOutput[];
}

const DEFAULT_ORDER: SortOrder = 'desc';

export class FetchAllSlugs {
  constructor(private readonly queryService: FetchAllSlugsQueryService) {}

  async execute(input: FetchAllSlugsInput): Promise<FetchAllSlugsOutput> {
    const orderBy = input.orderBy ?? DEFAULT_ORDER;

    const slugRecords = await this.queryService.fetchAllSlugs({
      locale: input.locale,
      orderBy,
    });

    return {
      slugs: slugRecords.map((record) => ({
        id: record.id,
        slug: record.slug,
        revisionDate: record.revisionDate,
      })),
    };
  }
}
