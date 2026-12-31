import type { Metadata } from 'next';
import { ArticleHeading } from '../../../../../components/article-heading/ArticleHeading';
import { Markdown } from '../../../../../components/markdown';
import { PageLayout } from '../../../../../components/page-layout';
import { ScrollToTopButton } from '../../../../../components/scroll-to-top-button/ScrollToTopButton';
import { Sidebar } from '../../../../../components/sidebar/Sidebar';
import {
  extractHeadings,
  TableOfContents,
} from '../../../../../components/table-of-contents';
import { localizedPath } from '../../../../../i18n/localizedPath';
import { resolvePageLocale } from '../../../../../i18n/resolvePageLocale';
import { isPublishedLocale } from '../../../../../i18n/settings';
import {
  createFetchAllSlugsUseCase,
  createFetchPostUseCase,
  getDefaultOgImageUrl,
} from '../../../../../infrastructure/di';
import { BLOG_SITE_NAME } from '../../../../siteMetadata';
import { handlePostFetchError } from './handlePostFetchError';

export const revalidate = 3600;

export interface BlogPostStaticParameter {
  id: string;
  slug: string;
}

export async function generateStaticParams({
  params,
}: {
  params: { locale: string };
}): Promise<BlogPostStaticParameter[]> {
  if (!isPublishedLocale(params.locale)) {
    return [];
  }

  const fetchAllSlugs = createFetchAllSlugsUseCase();
  const { slugs } = await fetchAllSlugs.execute({
    locale: params.locale,
  });

  return slugs.map((slug) => ({
    id: slug.id,
    slug: slug.slug,
  }));
}

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/blog/[id]/[slug]'>): Promise<Metadata> {
  const locale = await resolvePageLocale(params);
  const { id } = await params;

  const fetchPost = createFetchPostUseCase();
  const { post: article } = await fetchPost
    .execute({ id, locale })
    .catch((error) => handlePostFetchError(error, id));

  const ogImageUrl = article.ogImageUrl ?? getDefaultOgImageUrl();

  return {
    title: article.title,
    description: article.excerpt || '',
    alternates: {
      canonical: localizedPath(locale, `/blog/${article.slug}`),
    },
    openGraph: {
      title: article.title,
      description: article.excerpt || '',
      type: 'article',
      locale: 'ja_JP',
      siteName: BLOG_SITE_NAME,
      images: [{ url: ogImageUrl, width: 1200, height: 630 }],
      publishedTime: article.releaseDate,
      authors: article.author ? [article.author.name] : undefined,
      tags: article.tags.length > 0 ? [...article.tags] : undefined,
    },
    twitter: {
      card: 'summary_large_image',
      title: article.title,
      description: article.excerpt || '',
      images: [ogImageUrl],
    },
  };
}

export default async function Page({
  params,
}: PageProps<'/[locale]/blog/[id]/[slug]'>) {
  const locale = await resolvePageLocale(params);
  const { id } = await params;

  const fetchPost = createFetchPostUseCase();

  const { post: article } = await fetchPost
    .execute({ id, locale })
    .catch((error) => handlePostFetchError(error, id));

  return (
    <PageLayout
      floatingActions={
        <PageLayout.FloatingActions>
          <TableOfContents headings={extractHeadings(article.content)} />
          <ScrollToTopButton />
        </PageLayout.FloatingActions>
      }
    >
      <PageLayout.Row>
        <ArticleHeading article={article} />
      </PageLayout.Row>
      <PageLayout.Row>
        <PageLayout.Content className="xl:col-start-2 xl:col-end-9">
          <Markdown content={article.content} />
        </PageLayout.Content>
        <PageLayout.Aside colStart={9} colEnd={12}>
          <Sidebar />
        </PageLayout.Aside>
      </PageLayout.Row>
    </PageLayout>
  );
}
