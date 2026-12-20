import type { Locale } from '../../../../shared/locale';
import type { SortOrder } from '../../shared';

export interface SlugRecord {
  id: string;
  slug: string;
  revisionDate: string;
}

export interface FetchAllSlugsParams {
  locale: Locale;
  orderBy: SortOrder;
}

export interface FetchAllSlugsQueryService {
  fetchAllSlugs(params: FetchAllSlugsParams): Promise<SlugRecord[]>;
}
