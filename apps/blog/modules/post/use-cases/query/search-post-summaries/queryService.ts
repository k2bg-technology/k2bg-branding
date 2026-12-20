import type { Locale } from '../../../../shared/locale';
import type { PostSummaryOutput, SortOrder } from '../../shared';

export interface SearchPostSummariesParams {
  locale: Locale;
  query: string;
  page: number;
  pageSize: number;
  orderBy: SortOrder;
}

export interface SearchPostSummariesResult {
  posts: PostSummaryOutput[];
  totalCount: number;
}

export interface SearchPostSummariesQueryService {
  searchPostSummaries(
    params: SearchPostSummariesParams
  ): Promise<SearchPostSummariesResult>;
}
