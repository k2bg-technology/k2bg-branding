import type { media } from '../../../../../../infrastructure/drizzle/schema';
import {
  DomainError,
  Extension,
  Height,
  Media,
  MediaId,
  MediaName,
  MediaType,
  SourceFile,
  SourceUrl,
  TargetUrl,
  Width,
} from '../../../../domain';
import { MappingError } from '../../../shared';

type MediaRow = typeof media.$inferSelect;
type MediaInsert = typeof media.$inferInsert;

export function toDomain(row: MediaRow): Media {
  try {
    if (row.type !== MediaType.IMAGE && row.type !== MediaType.VIDEO) {
      throw new MappingError('Unknown media type');
    }

    return Media.create({
      id: MediaId.create(row.id),
      type: row.type,
      name: MediaName.create(row.name),
      sourceFile:
        row.sourceFile === null ? null : SourceFile.create(row.sourceFile),
      sourceUrl:
        row.sourceUrl === null ? null : SourceUrl.create(row.sourceUrl),
      targetUrl:
        row.targetUrl === null ? null : TargetUrl.create(row.targetUrl),
      extension:
        row.extension === null ? null : Extension.create(row.extension),
      width: Width.create(row.width),
      height: Height.create(row.height),
    });
  } catch (error) {
    if (!(error instanceof DomainError)) throw error;
    throw new MappingError('Invalid persisted media', error);
  }
}

export function toPersistence(item: Media, now: Date): MediaInsert {
  if (!item.width || !item.height) {
    throw new MappingError('Persisted media requires dimensions');
  }

  return {
    id: item.id.getValue(),
    source: 'MARKDOWN',
    type: item.type,
    name: item.name.getValue(),
    sourceFile: item.sourceFile?.getValue() ?? null,
    sourceUrl: item.sourceUrl?.getValue() ?? null,
    targetUrl: item.targetUrl?.getValue() ?? null,
    extension: item.extension?.getValue() ?? null,
    width: item.width.getValue(),
    height: item.height.getValue(),
    archivedAt: null,
    updatedAt: now,
  };
}
