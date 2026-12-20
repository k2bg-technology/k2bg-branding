import type { Locale } from '../../../../shared/locale';
import type { PostSummaryOutput, SortOrder } from '../../shared';

export interface FetchPostSummariesParams {
  locale: Locale;
  page: number;
  pageSize: number;
  orderBy: SortOrder;
}

export interface FetchPostSummariesResult {
  posts: PostSummaryOutput[];
  totalCount: number;
}

export interface FetchPostSummariesQueryService {
  fetchPostSummaries(
    params: FetchPostSummariesParams
  ): Promise<FetchPostSummariesResult>;
}
