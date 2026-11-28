import type { Logger } from '../../shared/logger';
import type {
  ImportPostsInput,
  ImportPostsResult,
  MarkdownPostImportRepository,
} from './markdownPostImportRepository';

export class ImportPostsFromBundle {
  constructor(
    private readonly repository: MarkdownPostImportRepository,
    private readonly logger: Logger
  ) {}
  async execute(input: ImportPostsInput): Promise<ImportPostsResult> {
    const result = await this.repository.replaceAll(input);
    if (result.takenOverPostIds.length > 0) {
      this.logger.warn(
        { postIds: result.takenOverPostIds },
        'Markdown posts took over Notion posts'
      );
    }
    return result;
  }
}
