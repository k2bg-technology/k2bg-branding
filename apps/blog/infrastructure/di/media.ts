import { NotionMediaRepository } from '../../modules/media/adapters';
import { DrizzleMediaRepository } from '../../modules/media/adapters/output/repositories/drizzle/mediaRepository';
import { FallbackMediaRepository } from '../../modules/media/adapters/output/repositories/fallback/mediaRepository';
import { FetchMedia } from '../../modules/media/use-cases';
import { getDrizzleClient } from '../drizzle';
import { getNotionClient } from '../notion';

export function createFetchMediaUseCase(): FetchMedia {
  const notionClient = getNotionClient();
  return new FetchMedia(
    new FallbackMediaRepository(
      new DrizzleMediaRepository(getDrizzleClient()),
      new NotionMediaRepository(notionClient)
    )
  );
}
