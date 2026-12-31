import type { Metadata } from 'next';

import { Markdown } from '../../../components/markdown';
import { PageHeading } from '../../../components/page-heading/PageHeading';
import { PageLayout } from '../../../components/page-layout';
import { ScrollToTopButton } from '../../../components/scroll-to-top-button/ScrollToTopButton';
import { Sidebar } from '../../../components/sidebar/Sidebar';
import { formatMessage } from '../../../i18n/formatMessage';
import { localizedPath } from '../../../i18n/localizedPath';
import { resolvePageLocale } from '../../../i18n/resolvePageLocale';
import { getTranslations } from '../../../i18n/translations';
import {
  createFetchPostUseCase,
  getDefaultOgImageUrl,
} from '../../../infrastructure/di';
import { BLOG_SITE_NAME } from '../../siteMetadata';

const CONCEPT_PAGE_ID = process.env.NOTION_CONCEPT_PAGE_ID ?? '';
const defaultOgImageUrl = getDefaultOgImageUrl();

export const revalidate = 3600;

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/concept'>): Promise<Metadata> {
  const locale = await resolvePageLocale(params);
  const translations = await getTranslations();
  const conceptDescription = formatMessage(translations.concept.description, {
    siteName: BLOG_SITE_NAME,
  });

  return {
    title: translations.concept.title,
    description: conceptDescription,
    alternates: {
      canonical: localizedPath(locale, '/concept'),
    },
    openGraph: {
      title: translations.concept.title,
      description: conceptDescription,
      type: 'website',
      locale: 'ja_JP',
      url: localizedPath(locale, '/concept'),
      siteName: BLOG_SITE_NAME,
      images: [{ url: defaultOgImageUrl, width: 1200, height: 630 }],
    },
    twitter: {
      card: 'summary_large_image',
      title: translations.concept.title,
      description: conceptDescription,
      images: [defaultOgImageUrl],
    },
  };
}

export default async function Page({ params }: PageProps<'/[locale]/concept'>) {
  const locale = await resolvePageLocale(params);
  const fetchPost = createFetchPostUseCase();
  const { post: article } = await fetchPost.execute({
    id: CONCEPT_PAGE_ID,
    locale,
  });

  return (
    <PageLayout
      floatingActions={
        <PageLayout.FloatingActions>
          <ScrollToTopButton />
        </PageLayout.FloatingActions>
      }
    >
      <PageLayout.Row>
        <PageHeading article={article} />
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
