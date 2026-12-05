import type { Media as BundleMedia, ContentBundleIssue } from 'content-schema';
import {
  DomainError,
  Extension,
  Height,
  Media,
  MediaId,
  MediaName,
  SourceFile,
  SourceUrl,
  TargetUrl,
  Width,
} from '../../../domain';

type MediaMappingResult =
  | { success: true; media: Media[] }
  | { success: false; issues: ContentBundleIssue[] };

export function contentBundleToMedia(
  items: readonly BundleMedia[]
): MediaMappingResult {
  const media: Media[] = [];
  const issues: ContentBundleIssue[] = [];

  for (const item of items) {
    try {
      media.push(
        Media.create({
          id: MediaId.create(item.id),
          type: item.type,
          name: MediaName.create(item.name),
          sourceFile:
            item.sourceFile === undefined
              ? null
              : SourceFile.create(item.sourceFile),
          sourceUrl:
            item.sourceUrl === undefined
              ? null
              : SourceUrl.create(item.sourceUrl),
          targetUrl:
            item.targetUrl === undefined
              ? null
              : TargetUrl.create(item.targetUrl),
          extension:
            item.extension === undefined
              ? null
              : Extension.create(item.extension),
          width: Width.create(item.width),
          height: Height.create(item.height),
        })
      );
    } catch (error) {
      if (!(error instanceof DomainError)) throw error;
      issues.push({
        item: `media/${item.id}`,
        field: '',
        message: error.message,
      });
    }
  }

  return issues.length > 0
    ? { success: false, issues }
    : { success: true, media };
}
