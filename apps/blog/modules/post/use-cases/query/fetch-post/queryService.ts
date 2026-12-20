import type { Locale } from '../../../../shared/locale';
import type { Post, PostId } from '../../../domain';
import type { AuthorOutput } from '../../shared';

export interface PostTranslationRecord {
  locale: Locale;
  /** The raw slug column value, without the post id. */
  slug: string;
}

export interface FetchPostResult {
  post: Post;
  author: AuthorOutput | null;
  translations: PostTranslationRecord[];
}

export interface FetchPostQueryService {
  fetchPost(id: PostId, locale: Locale): Promise<FetchPostResult | null>;
}
