import { logger } from 'logger';
import { revalidatePath } from 'next/cache';

import { DEFAULT_LOCALE } from '../../modules/shared/locale';

const revalidationLogger = logger.child({ module: 'revalidation' });

const BLOG_PAGE_PATTERNS = [
  '/[locale]/blog',
  '/[locale]/blog/[id]/[slug]',
  '/[locale]/category/[category]',
  '/[locale]/concept',
] as const;

// Next.js tags a regenerated feed with its public path, so only the pattern's
// layout tag matches both the build-time and the regenerated response.
const FEED_ROUTE_PATTERN = '/[locale]/feed.xml';

const SITEMAP_PATH = '/sitemap.xml';

const LOCALIZED_SEGMENTS = ['blog', 'category', 'concept', 'contact', 'search'];

export function revalidateBlogPages(): void {
  try {
    BLOG_PAGE_PATTERNS.forEach((pattern) => {
      revalidatePath(pattern, 'page');
    });
    revalidatePath(FEED_ROUTE_PATTERN, 'layout');
    revalidatePath(SITEMAP_PATH);
    revalidationLogger.info('Revalidated all blog pages');
  } catch (error) {
    revalidationLogger.error({ error }, 'Failed to revalidate blog pages');
    throw error;
  }
}

export function revalidateBlogPath(path: string): void {
  try {
    if (isFeedPath(path)) {
      revalidatePath(FEED_ROUTE_PATTERN, 'layout');
    } else {
      revalidatePath(toRoutePath(path));
    }
    revalidationLogger.info({ path }, 'Revalidated path');
  } catch (error) {
    revalidationLogger.error({ error, path }, 'Failed to revalidate path');
    throw error;
  }
}

function isFeedPath(path: string): boolean {
  return /^(?:\/(?:ja|en))?\/feed\.xml\/?$/.test(path);
}

// Callers send public paths; pages are cached under their route path.
function toRoutePath(path: string): string {
  const [, firstSegment] = path.split('/');

  return LOCALIZED_SEGMENTS.includes(firstSegment)
    ? `/${DEFAULT_LOCALE}${path}`
    : path;
}
