import type { Locale } from '../../../../shared/locale';
import type { Category } from '../../../domain';
import type { PostSummaryOutput, SortOrder } from '../../shared';

export interface FetchPostSummariesByCategoryParams {
  locale: Locale;
  category: Category;
  page: number;
  pageSize: number;
  orderBy: SortOrder;
}

export interface FetchPostSummariesByCategoryResult {
  posts: PostSummaryOutput[];
  totalCount: number;
}

export interface FetchPostSummariesByCategoryQueryService {
  fetchPostSummariesByCategory(
    params: FetchPostSummariesByCategoryParams
  ): Promise<FetchPostSummariesByCategoryResult>;
}
