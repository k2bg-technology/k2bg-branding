import { type PostOutput, SyncError, toPostOutput } from '../../shared';
import type { Logger } from '../../shared/logger';
import type { ExternalPostSource } from './externalPostSource';
import type { PostBatchRepository } from './postBatchRepository';

export interface SyncPostsFromExternalOutput {
  syncedPosts: PostOutput[];
  count: number;
}

export class SyncPostsFromExternal {
  constructor(
    private readonly externalSource: ExternalPostSource,
    private readonly batchRepository: PostBatchRepository,
    private readonly logger: Logger
  ) {}

  async execute(): Promise<SyncPostsFromExternalOutput> {
    try {
      const { posts, authors } = await this.externalSource.fetchAll();

      const { skippedPostIds } =
        posts.length > 0
          ? await this.batchRepository.upsertAll(posts, authors)
          : { skippedPostIds: [] };
      if (skippedPostIds.length > 0) {
        this.logger.warn(
          { postIds: skippedPostIds },
          'Skipped Notion posts owned by Markdown'
        );
      }
      const syncedPosts = posts.filter(
        (post) => !skippedPostIds.includes(post.id.getValue())
      );
      return {
        syncedPosts: syncedPosts.map((post) => toPostOutput(post, null)),
        count: syncedPosts.length,
      };
    } catch (error) {
      if (error instanceof SyncError) {
        throw error;
      }
      throw new SyncError(
        `Failed to sync posts from external source: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`
      );
    }
  }
}
