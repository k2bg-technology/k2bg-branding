import type { ContentBundle, ContentBundleIssue } from 'content-schema';
import {
  AuthorId,
  Content,
  DomainError,
  Excerpt,
  ImageUrl,
  Post,
  PostId,
  ReleaseDate,
  RevisionDate,
  Slug,
  Tags,
  Title,
} from '../../../domain';
import type { AuthorRecord } from '../../../use-cases';
import { DEFAULT_VALUES } from '../../shared/constants';

export type ContentBundleMappingResult =
  | { success: true; posts: Post[]; authors: AuthorRecord[] }
  | { success: false; issues: ContentBundleIssue[] };

export function contentBundleToPosts(
  bundle: ContentBundle
): ContentBundleMappingResult {
  const posts: Post[] = [];
  const issues: ContentBundleIssue[] = [];
  const authors = new Map<string, AuthorRecord>();
  for (const item of [...bundle.posts, ...bundle.pages]) {
    if (item.status !== 'PUBLISHED') continue;
    try {
      const author = item.author ? bundle.authors[item.author] : undefined;
      posts.push(
        Post.reconstitute({
          id: PostId.create(item.id),
          locale: bundle.locale,
          title: Title.create(item.title),
          content: Content.create(item.content),
          type: item.type,
          excerpt: item.excerpt
            ? Excerpt.create(item.excerpt)
            : Excerpt.empty(),
          imageUrl: ImageUrl.create(
            item.heroImage ?? DEFAULT_VALUES.PLACEHOLDER_IMAGE_URL
          ),
          slug: Slug.create(item.slug),
          status: item.status,
          category: item.category,
          tags: Tags.create(item.tags),
          authorId: AuthorId.create(
            author?.id ?? DEFAULT_VALUES.ANONYMOUS_AUTHOR_UUID
          ),
          releaseDate: ReleaseDate.create(item.releaseDate),
          revisionDate: RevisionDate.create(item.revisionDate),
          createdAt: new Date(item.createdAt),
          updatedAt: new Date(item.updatedAt),
          deletedAt: null,
        })
      );
      if (author)
        authors.set(author.id, {
          id: author.id,
          name: author.name,
          avatarUrl: author.avatarUrl ?? null,
        });
    } catch (error) {
      if (!(error instanceof DomainError)) throw error;
      issues.push({
        item: `${item.type === 'ARTICLE' ? 'posts' : 'pages'}/${item.id}`,
        field: '',
        message: error.message,
      });
    }
  }
  return issues.length > 0
    ? { success: false, issues }
    : { success: true, posts, authors: Array.from(authors.values()) };
}
