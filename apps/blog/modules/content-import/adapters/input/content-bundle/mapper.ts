import type { ContentBundle, ContentBundleIssue } from 'content-schema';
import { contentBundleToAffiliates } from '../../../../affiliate/adapters/input/content-bundle/mapper';
import { contentBundleToMedia } from '../../../../media/adapters/input/content-bundle/mapper';
import { contentBundleToPosts } from '../../../../post/adapters/input/content-bundle';
import type { ContentImportInput } from '../../../use-cases/import-content-bundle/contentImportRepository';

type ContentBundleMappingResult =
  | {
      success: true;
      content: Pick<
        ContentImportInput,
        'posts' | 'authors' | 'media' | 'affiliates'
      >;
    }
  | { success: false; issues: ContentBundleIssue[] };

export function mapContentBundle(
  bundle: ContentBundle
): ContentBundleMappingResult {
  const posts = contentBundleToPosts(bundle);
  const media = contentBundleToMedia(bundle.media);
  const affiliates = contentBundleToAffiliates(bundle.affiliates);

  if (posts.success && media.success && affiliates.success) {
    return {
      success: true,
      content: {
        posts: posts.posts,
        authors: posts.authors,
        media: media.media,
        affiliates: affiliates.affiliates,
      },
    };
  }

  return {
    success: false,
    issues: [
      ...(posts.success ? [] : posts.issues),
      ...(media.success ? [] : media.issues),
      ...(affiliates.success ? [] : affiliates.issues),
    ],
  };
}
