import {
  AffiliateType,
  type ContentBundle,
  type ContentBundleIssue,
  MediaType,
  PostStatus,
} from 'content-schema';
import { contentBundleToAffiliates } from '../../../../affiliate/adapters/input/content-bundle/mapper';
import { contentBundleToMedia } from '../../../../media/adapters/input/content-bundle/mapper';
import {
  contentBundleToPosts,
  getBundleItemKey,
} from '../../../../post/adapters/input/content-bundle';
import { Locale } from '../../../../shared/locale';
import type { ContentImportInput } from '../../../use-cases/import-content-bundle/contentImportRepository';
import type { ContentImage } from '../../../use-cases/import-content-bundle/imageStore';

type ContentBundleMappingResult =
  | {
      success: true;
      content: Pick<
        ContentImportInput,
        'locales' | 'posts' | 'authors' | 'media' | 'affiliates'
      >;
      images: ContentImage[];
    }
  | { success: false; issues: ContentBundleIssue[] };

export function mapContentBundle(
  bundle: ContentBundle
): ContentBundleMappingResult {
  const posts = contentBundleToPosts(bundle);
  const media = contentBundleToMedia(bundle.media);
  const affiliates = contentBundleToAffiliates(bundle.affiliates);

  if (!posts.success || !media.success || !affiliates.success) {
    return {
      success: false,
      issues: [
        ...(posts.success ? [] : posts.issues),
        ...(media.success ? [] : media.issues),
        ...(affiliates.success ? [] : affiliates.issues),
      ],
    };
  }

  const images: ContentImage[] = [];
  for (const collection of ['posts', 'pages'] as const) {
    for (const item of bundle[collection]) {
      // The locales of one id share one hero image, and a published translation
      // always has a published "ja" item, so the "ja" item stands for the id.
      if (item.status !== PostStatus.PUBLISHED || item.locale !== Locale.JA)
        continue;
      images.push({
        id: item.id,
        sourceUrl: item.heroImage ?? null,
        item: getBundleItemKey(bundle.formatVersion, collection, item),
        field: 'heroImage',
      });
    }
  }
  for (const item of media.media) {
    if (item.type !== MediaType.IMAGE) continue;
    const id = item.id.getValue();
    images.push({
      id,
      sourceUrl: item.getEffectiveSource(),
      item: `media/${id}`,
      field: item.sourceFile ? 'sourceFile' : 'sourceUrl',
    });
  }
  for (const item of bundle.affiliates) {
    if (
      item.type !== AffiliateType.BANNER &&
      item.type !== AffiliateType.PRODUCT
    )
      continue;
    images.push({
      id: item.id,
      sourceUrl: item.image.src,
      item: `affiliates/${item.id}`,
      field: 'image.src',
    });
  }

  return {
    success: true,
    content: {
      locales: bundle.formatVersion === 1 ? [Locale.JA] : Object.values(Locale),
      posts: posts.posts,
      authors: posts.authors,
      media: media.media,
      affiliates: affiliates.affiliates,
    },
    images,
  };
}
