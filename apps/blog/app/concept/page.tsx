import type { Metadata } from 'next';

import { Markdown } from '../../components/markdown';
import { PageHeading } from '../../components/page-heading/PageHeading';
import { PageLayout } from '../../components/page-layout';
import { ScrollToTopButton } from '../../components/scroll-to-top-button/ScrollToTopButton';
import { Sidebar } from '../../components/sidebar/Sidebar';
import {
  createFetchPostUseCase,
  getDefaultOgImageUrl,
} from '../../infrastructure/di';
import { DEFAULT_LOCALE } from '../../modules/shared/locale';
import { BLOG_SITE_NAME } from '../siteMetadata';

const CONCEPT_PAGE_ID = process.env.NOTION_CONCEPT_PAGE_ID ?? '';
const conceptDescription = `${BLOG_SITE_NAME} のコンセプトを紹介します。`;
const defaultOgImageUrl = getDefaultOgImageUrl();

export const revalidate = 3600;

export const metadata: Metadata = {
  title: 'コンセプトページ',
  description: conceptDescription,
  alternates: {
    canonical: '/concept',
  },
  openGraph: {
    title: 'コンセプトページ',
    description: conceptDescription,
    type: 'website',
    locale: 'ja_JP',
    url: '/concept',
    siteName: BLOG_SITE_NAME,
    images: [{ url: defaultOgImageUrl, width: 1200, height: 630 }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'コンセプトページ',
    description: conceptDescription,
    images: [defaultOgImageUrl],
  },
};

export default async function Page() {
  const fetchPost = createFetchPostUseCase();
  const { post: article } = await fetchPost.execute({
    id: CONCEPT_PAGE_ID,
    locale: DEFAULT_LOCALE,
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
