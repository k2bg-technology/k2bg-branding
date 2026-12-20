export const PostType = {
  ARTICLE: 'ARTICLE',
  PAGE: 'PAGE',
} as const;

export type PostType = (typeof PostType)[keyof typeof PostType];

export const PostStatus = {
  IDEA: 'IDEA',
  DRAFT: 'DRAFT',
  PREVIEW: 'PREVIEW',
  PUBLISHED: 'PUBLISHED',
  ARCHIVED: 'ARCHIVED',
} as const;

export type PostStatus = (typeof PostStatus)[keyof typeof PostStatus];

export const Category = {
  ENGINEERING: 'ENGINEERING',
  DESIGN: 'DESIGN',
  DATA_SCIENCE: 'DATA_SCIENCE',
  LIFE_STYLE: 'LIFE_STYLE',
  OTHER: 'OTHER',
} as const;

export type Category = (typeof Category)[keyof typeof Category];

export const EmbedType = {
  AFFILIATE_PRODUCT: 'AFFILIATE_PRODUCT',
  AFFILIATE_BANNER: 'AFFILIATE_BANNER',
  AFFILIATE_TEXT: 'AFFILIATE_TEXT',
  MEDIA_IMAGE: 'MEDIA_IMAGE',
  MEDIA_VIDEO: 'MEDIA_VIDEO',
  MEDIA_AUDIO: 'MEDIA_AUDIO',
} as const;

export type EmbedType = (typeof EmbedType)[keyof typeof EmbedType];

export const MediaType = {
  IMAGE: 'IMAGE',
  VIDEO: 'VIDEO',
} as const;

export type MediaType = (typeof MediaType)[keyof typeof MediaType];

export const AffiliateType = {
  BANNER: 'BANNER',
  PRODUCT: 'PRODUCT',
  TEXT: 'TEXT',
  SUB_PROVIDER: 'SUB_PROVIDER',
} as const;

export type AffiliateType = (typeof AffiliateType)[keyof typeof AffiliateType];

export const Locale = {
  JA: 'ja',
  EN: 'en',
} as const;

export type Locale = (typeof Locale)[keyof typeof Locale];

export const DEFAULT_LOCALE = Locale.JA;
