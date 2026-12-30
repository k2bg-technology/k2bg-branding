import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { z } from 'zod';
import { Articles } from '../../../../components/articles/Articles';
import { ArticlesSkeleton } from '../../../../components/articles/ArticlesSkeleton';
import { PageLayout } from '../../../../components/page-layout';
import { ScrollToTopButton } from '../../../../components/scroll-to-top-button/ScrollToTopButton';
import { localizedPath } from '../../../../i18n/localizedPath';
import { resolvePageLocale } from '../../../../i18n/resolvePageLocale';
import { getTranslations } from '../../../../i18n/translations';
import {
  createFetchPostSummariesByCategoryUseCase,
  getDefaultOgImageUrl,
} from '../../../../infrastructure/di';
import { postLogger } from '../../../../modules/post/adapters/shared/logger';
import { getCategoryDisplayName } from '../../../../modules/post/domain';
import { UseCaseError } from '../../../../modules/post/use-cases/shared';
import {
  BLOG_SITE_NAME,
  isListedCategory,
  LISTED_CATEGORIES,
  type ListedCategory,
} from '../../../siteMetadata';

const PAGE_SIZE = 6;

export const revalidate = 3600;

const searchParamsSchema = z.object({
  page: z.union([z.string(), z.array(z.string())]).default('1'),
});

export interface CategoryStaticParameter {
  category: ListedCategory;
}

export async function generateStaticParams(): Promise<
  CategoryStaticParameter[]
> {
  return LISTED_CATEGORIES.map((category) => ({
    category,
  }));
}

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/category/[category]'>): Promise<Metadata> {
  const locale = await resolvePageLocale(params);
  const { category } = await params;
  if (!isListedCategory(category)) {
    notFound();
  }

  const translations = await getTranslations();
  const ogImageUrl = getDefaultOgImageUrl();
  const displayName = getCategoryDisplayName(category);
  const description = translations.category.descriptions[category];

  return {
    title: displayName,
    description,
    alternates: {
      canonical: localizedPath(locale, `/category/${category}`),
    },
    openGraph: {
      title: displayName,
      description,
      type: 'website',
      locale: 'ja_JP',
      siteName: BLOG_SITE_NAME,
      images: [{ url: ogImageUrl, width: 1200, height: 630 }],
    },
    twitter: {
      card: 'summary_large_image',
      title: displayName,
      description,
      images: [ogImageUrl],
    },
  };
}

export default async function Page({
  params,
  searchParams,
}: PageProps<'/[locale]/category/[category]'>) {
  const locale = await resolvePageLocale(params);
  const { category } = await params;
  if (!isListedCategory(category)) {
    notFound();
  }
  const listedCategory = category;

  const { page } = searchParamsSchema.parse(await searchParams);
  const currentPage = Number(page);

  const fetchPostSummariesByCategory =
    createFetchPostSummariesByCategoryUseCase();

  async function fetchArticles() {
    return fetchPostSummariesByCategory
      .execute({
        locale,
        category: listedCategory,
        page: currentPage,
        pageSize: PAGE_SIZE,
      })
      .catch((error) => {
        if (error instanceof UseCaseError) {
          postLogger.warn(
            { err: error, category: listedCategory, page: currentPage },
            'Invalid category page request'
          );
        } else {
          postLogger.error(
            { err: error, category: listedCategory, page: currentPage },
            'Failed to fetch post summaries by category'
          );
        }
        notFound();
      });
  }

  return (
    <PageLayout
      floatingActions={
        <PageLayout.FloatingActions>
          <ScrollToTopButton />
        </PageLayout.FloatingActions>
      }
    >
      <h1 className="col-span-full text-heading-1 font-bold">
        {getCategoryDisplayName(listedCategory)}
      </h1>
      <Suspense key={currentPage} fallback={<ArticlesSkeleton />}>
        <Articles
          fetchArticles={fetchArticles}
          basePath={localizedPath(locale, `/category/${listedCategory}`)}
        />
      </Suspense>
    </PageLayout>
  );
}
