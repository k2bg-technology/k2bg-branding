import { eq } from 'drizzle-orm';
import type { DrizzleClient } from '../../../../../../infrastructure/drizzle/client';
import { media } from '../../../../../../infrastructure/drizzle/schema';
import type { Media, MediaId } from '../../../../domain';
import { RepositoryError } from '../../../shared';
import { toDomain } from './mapper';

export type MediaLookup =
  | { status: 'active'; media: Media }
  | { status: 'archived' }
  | { status: 'absent' };

export class DrizzleMediaRepository {
  constructor(private readonly database: DrizzleClient) {}

  async lookup(id: MediaId): Promise<MediaLookup> {
    try {
      const [row] = await this.database
        .select()
        .from(media)
        .where(eq(media.id, id.getValue()));
      if (!row) return { status: 'absent' };
      if (row.archivedAt !== null) return { status: 'archived' };
      return { status: 'active', media: toDomain(row) };
    } catch (error) {
      if (error instanceof RepositoryError) throw error;
      throw new RepositoryError('Failed to look up media', error);
    }
  }
}
