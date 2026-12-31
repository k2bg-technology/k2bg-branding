import {
  isPublishedLocale,
  type Locale,
  PUBLISHED_LOCALES,
} from '../../../i18n/settings';
import { getTranslationsForLocale } from '../../../i18n/translations';
import { createFetchPostSummariesUseCase } from '../../../infrastructure/di';
import type { PostSummaryOutput } from '../../../modules/post/use-cases';
import { getBlogSiteBaseUrl } from '../../siteMetadata';
import { buildRssFeed } from './rss';

export const revalidate = 3600;

const PAGE_SIZE = 100;

export function generateStaticParams() {
  return PUBLISHED_LOCALES.map((locale) => ({ locale }));
}

// A route handler cannot read root params, so the locale comes from `params`.
export async function GET(
  _request: Request,
  { params }: RouteContext<'/[locale]/feed.xml'>
): Promise<Response> {
  const { locale } = await params;
  if (!isPublishedLocale(locale)) {
    return new Response(null, { status: 404 });
  }

  const posts = await fetchAllPublishedPostSummaries(locale);
  const rssFeed = buildRssFeed({
    baseUrl: getBlogSiteBaseUrl(),
    description: getTranslationsForLocale(locale).site.description,
    posts,
  });

  return new Response(rssFeed, {
    headers: {
      'Cache-Control': 's-maxage=3600, stale-while-revalidate=86400',
      'Content-Type': 'application/rss+xml; charset=utf-8',
    },
  });
}

async function fetchAllPublishedPostSummaries(locale: Locale) {
  const fetchPostSummaries = createFetchPostSummariesUseCase();
  const fetchPage = async (
    page: number,
    previousPosts: PostSummaryOutput[]
  ): Promise<PostSummaryOutput[]> => {
    const result = await fetchPostSummaries.execute({
      locale,
      page,
      pageSize: PAGE_SIZE,
    });
    const posts = previousPosts.concat(result.items);

    if (!result.hasNextPage) {
      return posts;
    }

    return fetchPage(page + 1, posts);
  };

  return fetchPage(1, []);
}
