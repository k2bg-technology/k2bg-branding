import type { Post } from '../../../domain';
import type { AuthorRecord } from '../sync-posts-from-external/authorRecord';

export interface ImportPostsInput {
  commitSha: string;
  formatVersion: number;
  locale: string;
  posts: Post[];
  authors: AuthorRecord[];
}
export interface ImportPostsResult {
  upsertedCount: number;
  unpublishedCount: number;
  takenOverPostIds: string[];
}
export interface MarkdownPostImportRepository {
  replaceAll(input: ImportPostsInput): Promise<ImportPostsResult>;
}
