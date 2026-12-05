import type { Media, MediaId, MediaRepository } from '../../../../domain';
import type { DrizzleMediaRepository } from '../drizzle/mediaRepository';

export class FallbackMediaRepository implements MediaRepository {
  constructor(
    private readonly primary: Pick<DrizzleMediaRepository, 'lookup'>,
    private readonly fallback: MediaRepository
  ) {}

  async findById(id: MediaId): Promise<Media | null> {
    const result = await this.primary.lookup(id);
    switch (result.status) {
      case 'active':
        return result.media;
      case 'archived':
        return null;
      case 'absent':
        return this.fallback.findById(id);
    }
  }
}
