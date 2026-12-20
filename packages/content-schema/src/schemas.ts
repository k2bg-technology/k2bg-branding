import { z } from 'zod';
import { validateCrossReferences } from './crossReferences';
import {
  AffiliateType,
  Category,
  DEFAULT_LOCALE,
  EmbedType,
  Locale,
  MediaType,
  PostStatus,
  PostType,
} from './enums';
import { UUID_PATTERN } from './uuid';

export const CONTENT_BUNDLE_FORMAT_VERSION = 2;

export const postTypeSchema = z.enum(PostType);
export const postStatusSchema = z.enum(PostStatus);
export const categorySchema = z.enum(Category);
export const embedTypeSchema = z.enum(EmbedType);
export const mediaTypeSchema = z.enum(MediaType);
export const affiliateTypeSchema = z.enum(AffiliateType);
export const localeSchema = z.enum(Locale);

const uuidSchema = z.string().regex(new RegExp(`^${UUID_PATTERN}$`));
const httpsUrlSchema = z.url({ protocol: /^https$/ });
const slugSchema = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);

export const postSchema = z.strictObject({
  id: uuidSchema,
  title: z.string().min(1).max(100),
  type: postTypeSchema,
  status: postStatusSchema,
  slug: slugSchema.max(100),
  excerpt: z.string().max(500),
  category: categorySchema,
  tags: z.array(z.string().min(1).max(30)).max(20),
  author: z.string().optional(),
  releaseDate: z.iso.date(),
  revisionDate: z.iso.date(),
  heroImage: httpsUrlSchema.optional(),
  content: z.string(),
  createdAt: z.iso.datetime({ offset: true }),
  updatedAt: z.iso.datetime({ offset: true }),
});

export type Post = z.infer<typeof postSchema>;

export const localizedPostSchema = z.strictObject({
  ...postSchema.shape,
  locale: localeSchema,
});

export type LocalizedPost = z.infer<typeof localizedPostSchema>;

export const mediaSchema = z
  .strictObject({
    id: uuidSchema,
    type: mediaTypeSchema,
    name: z.string().min(1),
    sourceFile: httpsUrlSchema.optional(),
    sourceUrl: httpsUrlSchema.optional(),
    targetUrl: httpsUrlSchema.optional(),
    width: z.int().positive(),
    height: z.int().positive(),
    extension: z
      .enum([
        'jpg',
        'jpeg',
        'png',
        'gif',
        'webp',
        'svg',
        'bmp',
        'ico',
        'avif',
        'mp4',
        'webm',
        'ogg',
        'mov',
        'avi',
      ])
      .optional(),
  })
  .refine(
    (media) => media.sourceFile !== undefined || media.sourceUrl !== undefined,
    {
      path: ['sourceUrl'],
      message: 'At least one of sourceFile or sourceUrl is required',
    }
  );

export type Media = z.infer<typeof mediaSchema>;

const affiliateFields = {
  id: uuidSchema,
  name: z.string().min(1),
  targetUrl: httpsUrlSchema,
  provider: z.string().min(1).max(50),
};
const imageSchema = z.strictObject({
  src: httpsUrlSchema,
  width: z.int().positive(),
  height: z.int().positive(),
});
const providerColorSchema = z
  .string()
  .regex(/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/);

export const affiliateSchema = z.discriminatedUnion('type', [
  z.strictObject({
    ...affiliateFields,
    type: z.literal(AffiliateType.BANNER),
    image: imageSchema,
  }),
  z.strictObject({
    ...affiliateFields,
    type: z.literal(AffiliateType.PRODUCT),
    image: imageSchema,
    providerColor: providerColorSchema,
    imageProvider: z.string().min(1).max(50),
    subProviders: z.array(uuidSchema),
  }),
  z.strictObject({ ...affiliateFields, type: z.literal(AffiliateType.TEXT) }),
  z.strictObject({
    ...affiliateFields,
    type: z.literal(AffiliateType.SUB_PROVIDER),
    providerColor: providerColorSchema,
  }),
]);

export type Affiliate = z.infer<typeof affiliateSchema>;

export const authorSchema = z.strictObject({
  id: uuidSchema,
  name: z.string().min(1),
  avatarUrl: httpsUrlSchema.optional(),
});

export type Author = z.infer<typeof authorSchema>;

export const authorsSchema = z.record(slugSchema.min(1), authorSchema);

export type Authors = z.infer<typeof authorsSchema>;

function isArticle(post: Post): boolean {
  return post.type === PostType.ARTICLE;
}
const articleTypeIssue = {
  path: ['type'],
  message: 'posts accepts only ARTICLE items',
};

function isPage(post: Post): boolean {
  return post.type === PostType.PAGE;
}
const pageTypeIssue = {
  path: ['type'],
  message: 'pages accepts only PAGE items',
};

const bundleV1ShapeSchema = z.strictObject({
  formatVersion: z.literal(1),
  locale: z.literal(DEFAULT_LOCALE),
  posts: z.array(postSchema.refine(isArticle, articleTypeIssue)),
  pages: z.array(postSchema.refine(isPage, pageTypeIssue)),
  media: z.array(mediaSchema),
  affiliates: z.array(affiliateSchema),
  authors: authorsSchema,
});

const bundleV2ShapeSchema = z.strictObject({
  formatVersion: z.literal(2),
  posts: z.array(localizedPostSchema.refine(isArticle, articleTypeIssue)),
  pages: z.array(localizedPostSchema.refine(isPage, pageTypeIssue)),
  media: z.array(mediaSchema),
  affiliates: z.array(affiliateSchema),
  authors: authorsSchema,
});

/** A bundle of any accepted format version, in the version 2 shape. */
export type ContentBundle = Omit<
  z.infer<typeof bundleV2ShapeSchema>,
  'formatVersion'
> & { formatVersion: 1 | 2 };

function normalizeBundleV1({
  locale,
  ...bundle
}: z.infer<typeof bundleV1ShapeSchema>): ContentBundle {
  return {
    ...bundle,
    posts: bundle.posts.map((post) => ({ ...post, locale })),
    pages: bundle.pages.map((page) => ({ ...page, locale })),
  };
}

// Cross-references are checked before the transform: a transform runs only on a
// shape without issues, which would hide them behind any field-level issue.
export const contentBundleSchema = z.discriminatedUnion('formatVersion', [
  bundleV1ShapeSchema
    .superRefine((bundle, context) =>
      validateCrossReferences(normalizeBundleV1(bundle), context)
    )
    .transform(normalizeBundleV1),
  bundleV2ShapeSchema.superRefine(validateCrossReferences),
]);
