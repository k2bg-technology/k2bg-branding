import { Category } from '../modules/post/domain';

export const BLOG_SITE_NAME = 'K2.B.G Technology Blog';

export const BLOG_THEME_COLOR = '#111827';

export const LISTED_CATEGORIES = [
  Category.ENGINEERING,
  Category.DESIGN,
  Category.DATA_SCIENCE,
  Category.LIFE_STYLE,
] as const;

export type ListedCategory = (typeof LISTED_CATEGORIES)[number];

export function isListedCategory(value: string): value is ListedCategory {
  return LISTED_CATEGORIES.some((category) => category === value);
}

export function getBlogSiteBaseUrl(): string {
  return process.env.BLOG_SITE_BASE_URL || 'http://localhost:3000';
}
