import { and, eq } from 'drizzle-orm';
import type { DrizzleClient } from '../../../../../../infrastructure/drizzle/client';
import { posts } from '../../../../../../infrastructure/drizzle/schema';
import { isLocale, type Locale } from '../../../../../shared/locale';
import type { PostId } from '../../../../domain';
import type {
  FetchPostQueryService,
  FetchPostResult,
  PostTranslationRecord,
} from '../../../../use-cases/query/fetch-post/queryService';
import { RepositoryError } from '../../../shared';
import { toDomain } from '../../repositories/drizzle/mapper';

export class DrizzleFetchPostQueryService implements FetchPostQueryService {
  constructor(private readonly db: DrizzleClient) {}

  async fetchPost(id: PostId, locale: Locale): Promise<FetchPostResult | null> {
    try {
      const rows = await this.db.query.posts.findMany({
        where: and(
          eq(posts.uuid, id.getValue()),
          eq(posts.status, 'PUBLISHED')
        ),
        with: { author: true },
      });

      const row = rows.find((candidate) => candidate.locale === locale);

      if (!row) {
        return null;
      }

      const translations: PostTranslationRecord[] = [];
      for (const sibling of rows) {
        if (sibling.locale !== locale && isLocale(sibling.locale)) {
          translations.push({ locale: sibling.locale, slug: sibling.slug });
        }
      }

      return {
        post: toDomain(row),
        author: row.author
          ? {
              id: row.author.uuid,
              name: row.author.name,
              avatarUrl: row.author.avatarUrl,
            }
          : null,
        translations,
      };
    } catch (error) {
      throw new RepositoryError('Failed to fetch post', error);
    }
  }
}
