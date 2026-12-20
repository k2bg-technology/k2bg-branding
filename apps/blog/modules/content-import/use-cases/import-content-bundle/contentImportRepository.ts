import type { Affiliate } from '../../../affiliate/domain';
import type { Media } from '../../../media/domain';
import type { Post } from '../../../post/domain';
import type { AuthorRecord } from '../../../post/use-cases';
import type { Locale } from '../../../shared/locale';

export interface ContentImportInput {
  commitSha: string;
  formatVersion: number;
  /** Locales whose Markdown posts the import replaces. A locale without posts has its Markdown posts archived. */
  locales: readonly Locale[];
  posts: Post[];
  authors: AuthorRecord[];
  media: Media[];
  affiliates: Affiliate[];
}

export interface ContentImportResult {
  upsertedCount: number;
  unpublishedCount: number;
  takenOverPostIds: string[];
  mediaUpsertedCount: number;
  mediaArchivedCount: number;
  affiliateUpsertedCount: number;
  affiliateArchivedCount: number;
}

export interface ContentImportRepository {
  /** @throws {ImportBusyError} When another import holds the persistence lock. */
  replaceAll(input: ContentImportInput): Promise<ContentImportResult>;
}
