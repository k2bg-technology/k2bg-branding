import { logger } from 'logger';
import { revalidatePath } from 'next/cache';

const revalidationLogger = logger.child({ module: 'revalidation' });

const BLOG_PAGE_PATHS = [
  '/blog',
  '/blog/[id]/[slug]',
  '/category/[category]',
  '/concept',
] as const;

// Route handlers are revalidated by their exact path: a 'page' type would never match them.
const BLOG_ROUTE_PATHS = ['/feed.xml'] as const;

export function revalidateBlogPages(): void {
  try {
    BLOG_PAGE_PATHS.forEach((path) => {
      revalidatePath(path, 'page');
    });
    BLOG_ROUTE_PATHS.forEach((path) => {
      revalidatePath(path);
    });
    revalidationLogger.info('Revalidated all blog pages');
  } catch (error) {
    revalidationLogger.error({ error }, 'Failed to revalidate blog pages');
    throw error;
  }
}

export function revalidateBlogPath(path: string): void {
  try {
    revalidatePath(path);
    revalidationLogger.info({ path }, 'Revalidated path');
  } catch (error) {
    revalidationLogger.error({ error, path }, 'Failed to revalidate path');
    throw error;
  }
}
