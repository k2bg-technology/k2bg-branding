import type { Logger } from '../../../post/use-cases/shared/logger';
import type {
  ContentImportInput,
  ContentImportRepository,
  ContentImportResult,
} from './contentImportRepository';

export class ImportContentBundle {
  constructor(
    private readonly repository: ContentImportRepository,
    private readonly logger: Logger
  ) {}

  async execute(input: ContentImportInput): Promise<ContentImportResult> {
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
