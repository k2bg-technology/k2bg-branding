import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { z } from 'zod';
import { Articles } from '../../../components/articles/Articles';
import { ArticlesSkeleton } from '../../../components/articles/ArticlesSkeleton';
import { PageLayout } from '../../../components/page-layout';
import { ScrollToTopButton } from '../../../components/scroll-to-top-button/ScrollToTopButton';
import { localizedPath } from '../../../i18n/localizedPath';
import { resolvePageLocale } from '../../../i18n/resolvePageLocale';
import { getTranslations } from '../../../i18n/translations';
import { createSearchPostSummariesUseCase } from '../../../infrastructure/di';
import { postLogger } from '../../../modules/post/adapters/shared/logger';
import { UseCaseError } from '../../../modules/post/use-cases/shared';

const PAGE_SIZE = 6;

const searchParamsSchema = z.object({
  page: z.union([z.string(), z.array(z.string())]).default('1'),
  query: z.union([z.string(), z.array(z.string())]).default(''),
});

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/search'>): Promise<Metadata> {
  await resolvePageLocale(params);
  const translations = await getTranslations();

  return {
    title: translations.search.title,
    robots: {
      index: false,
    },
  };
}

export default async function Page({
  params,
  searchParams,
}: PageProps<'/[locale]/search'>) {
  const locale = await resolvePageLocale(params);
  const { query, page } = searchParamsSchema.parse(await searchParams);
  const currentPage = Number(page);

  const searchPostSummaries = createSearchPostSummariesUseCase();

  async function fetchArticles() {
    try {
      return await searchPostSummaries.execute({
        locale,
        query: z.string().parse(query),
        page: currentPage,
        pageSize: PAGE_SIZE,
      });
    } catch (error) {
      if (error instanceof UseCaseError) {
        postLogger.warn(
          { err: error, page: currentPage },
          'Invalid search request'
        );
      } else {
        postLogger.error(
          { err: error, page: currentPage },
          'Failed to search post summaries'
        );
      }
      notFound();
    }
  }

  return (
    <PageLayout
      floatingActions={
        <PageLayout.FloatingActions>
          <ScrollToTopButton />
        </PageLayout.FloatingActions>
      }
    >
      <h1 className="col-span-full text-heading-1 font-bold capitalize py-4">
        {query}
      </h1>
      <Suspense key={`${currentPage}-${query}`} fallback={<ArticlesSkeleton />}>
        <Articles
          fetchArticles={fetchArticles}
          basePath={localizedPath(locale, '/search')}
        />
      </Suspense>
    </PageLayout>
  );
}
