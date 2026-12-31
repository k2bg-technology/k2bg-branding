import type { Metadata } from 'next';
import Link from 'next/link';

import { AuthorAvatar } from '../../../components/author-avatar/AuthorAvatar';
import { BlogCard } from '../../../components/blog-card';
import { CloudinaryImage } from '../../../components/cloudinary-image/CloudinaryImage';
import { PageLayout } from '../../../components/page-layout';
import { ScrollToTopButton } from '../../../components/scroll-to-top-button/ScrollToTopButton';
import { Sidebar } from '../../../components/sidebar/Sidebar';
import { localizedPath } from '../../../i18n/localizedPath';
import { resolvePageLocale } from '../../../i18n/resolvePageLocale';
import { getTranslations } from '../../../i18n/translations';
import {
  createFetchPostSummariesUseCase,
  getDefaultOgImageUrl,
} from '../../../infrastructure/di';
import { BLOG_SITE_NAME } from '../../siteMetadata';

const PAGE_SIZE = 8;

export const revalidate = 3600;

const defaultOgImageUrl = getDefaultOgImageUrl();

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/blog'>): Promise<Metadata> {
  const locale = await resolvePageLocale(params);
  const translations = await getTranslations();

  return {
    title: { absolute: BLOG_SITE_NAME },
    description: translations.site.description,
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        'max-snippet': -1,
        'max-image-preview': 'large',
        'max-video-preview': -1,
      },
    },
    openGraph: {
      title: BLOG_SITE_NAME,
      description: translations.site.description,
      type: 'website',
      locale: 'ja_JP',
      siteName: BLOG_SITE_NAME,
      images: [{ url: defaultOgImageUrl, width: 1200, height: 630 }],
    },
    twitter: {
      card: 'summary_large_image',
      title: BLOG_SITE_NAME,
      description: translations.site.description,
      images: [defaultOgImageUrl],
    },
    alternates: {
      canonical: localizedPath(locale, '/blog'),
    },
  };
}

export default async function Page({ params }: PageProps<'/[locale]/blog'>) {
  const locale = await resolvePageLocale(params);
  const fetchPostSummaries = createFetchPostSummariesUseCase();
  const { items: articles } = await fetchPostSummaries.execute({
    locale,
    pageSize: PAGE_SIZE,
  });

  const featureLatest = articles.at(0);
  const featuresRecently = articles.slice(1, 3);
  const featuresPreviously = articles.slice(4, 8);

  return (
    <PageLayout
      floatingActions={
        <PageLayout.FloatingActions>
          <ScrollToTopButton />
        </PageLayout.FloatingActions>
      }
    >
      <PageLayout.Row>
        {featureLatest && (
          <div className="col-start-1 col-end-8">
            <BlogCard className="flex-col gap-spacious">
              {featureLatest.imageUrl && (
                <Link
                  href={localizedPath(locale, `/blog/${featureLatest.slug}`)}
                  className="peer"
                  data-gtm="article_click_feature_latest_image"
                >
                  <BlogCard.Media className="relative w-full h-[18.75rem]">
                    <CloudinaryImage
                      publicId={featureLatest.id}
                      src={featureLatest.imageUrl}
                      alt="media"
                      className="absolute aspect-square h-full w-full object-cover hover:scale-105 transition-transform"
                      fill
                      sizes="(max-width: 1280px) calc(100vw - 3rem), 45rem"
                      priority
                      quality={30}
                    />
                  </BlogCard.Media>
                </Link>
              )}
              <BlogCard.Content
                category={
                  <Link
                    href={localizedPath(
                      locale,
                      `/category/${featureLatest.category}`
                    )}
                    data-gtm="article_click_feature_latest_category"
                  >
                    {featureLatest.category}
                  </Link>
                }
                heading={
                  <Link
                    href={localizedPath(locale, `/blog/${featureLatest.slug}`)}
                    className="heading-link"
                    data-gtm="article_click_feature_latest_heading"
                  >
                    <h2 className="text-heading-2 leading-heading-2 font-bold hover:text-base-black/80 hover:underline">
                      {featureLatest.title}
                    </h2>
                  </Link>
                }
                excerpt={featureLatest.excerpt ?? undefined}
                avatar={
                  featureLatest.author && (
                    <AuthorAvatar
                      name={featureLatest.author.name}
                      avatarUrl={featureLatest.author.avatarUrl}
                    />
                  )
                }
                date={featureLatest.releaseDate}
                className="peer-hover:[&>.heading-link]:underline peer-hover:[&>.heading-link]:text-base-black/80"
              />
            </BlogCard>
          </div>
        )}
        <div className="col-start-8 col-end-13 hidden xl:grid gap-y-8">
          {featuresRecently.map((article) => (
            <BlogCard key={article.title} className="flex-row gap-spacious">
              {article.imageUrl && (
                <Link
                  href={localizedPath(locale, `/blog/${article.slug}`)}
                  className="h-full peer"
                  data-gtm="article_click_feature_recently_image"
                >
                  <BlogCard.Media className="relative flex-none w-[10rem] h-[10rem]">
                    <CloudinaryImage
                      publicId={article.id}
                      alt="media"
                      src={article.imageUrl}
                      className="absolute aspect-square h-full w-full object-cover hover:scale-105 transition-transform"
                      fill
                      sizes="10rem"
                      priority
                      quality={30}
                    />
                  </BlogCard.Media>
                </Link>
              )}
              <BlogCard.Content
                category={
                  <Link
                    href={localizedPath(
                      locale,
                      `/category/${article.category}`
                    )}
                    data-gtm="article_click_feature_recently_category"
                  >
                    {article.category}
                  </Link>
                }
                heading={
                  <Link
                    href={localizedPath(locale, `/blog/${article.slug}`)}
                    className="heading-link"
                    data-gtm="article_click_feature_recently_heading"
                  >
                    <h2 className="text-heading-2 leading-heading-2 font-bold hover:text-base-black/80 hover:underline">
                      {article.title}
                    </h2>
                  </Link>
                }
                excerpt={article.excerpt ?? undefined}
                avatar={
                  article.author && (
                    <AuthorAvatar
                      name={article.author.name}
                      avatarUrl={article.author.avatarUrl}
                    />
                  )
                }
                date={article.releaseDate}
                className="peer-hover:[&>.heading-link]:underline peer-hover:[&>.heading-link]:text-base-black/80"
              />
            </BlogCard>
          ))}
        </div>
      </PageLayout.Row>
      <PageLayout.Divider />
      <PageLayout.Row>
        <PageLayout.Content colStart={1} colEnd={10}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-8 place-content-start">
            {featuresRecently.map((article) => (
              <div key={article.title} className="block xl:hidden">
                <BlogCard className="flex-col gap-spacious">
                  {article.imageUrl && (
                    <Link
                      href={localizedPath(locale, `/blog/${article.slug}`)}
                      className="h-full peer"
                      data-gtm="article_click_feature_recently_image"
                    >
                      <BlogCard.Media className="relative w-full h-[16rem]">
                        <CloudinaryImage
                          publicId={article.id}
                          src={article.imageUrl}
                          alt="media"
                          className="aspect-square h-full w-full object-cover hover:scale-105 transition-transform"
                          fill
                          sizes="(max-width: 768px) calc(100vw - 3rem), 22rem"
                          quality={30}
                        />
                      </BlogCard.Media>
                    </Link>
                  )}
                  <BlogCard.Content
                    category={
                      <Link
                        href={localizedPath(
                          locale,
                          `/category/${article.category}`
                        )}
                        data-gtm="article_click_feature_recently_category"
                      >
                        {article.category}
                      </Link>
                    }
                    heading={
                      <Link
                        href={localizedPath(locale, `/blog/${article.slug}`)}
                        className="heading-link"
                        data-gtm="article_click_feature_recently_heading"
                      >
                        <h2 className="text-heading-2 leading-heading-2 font-bold hover:text-base-black/80 hover:underline">
                          {article.title}
                        </h2>
                      </Link>
                    }
                    excerpt={article.excerpt ?? undefined}
                    avatar={
                      article.author && (
                        <AuthorAvatar
                          name={article.author.name}
                          avatarUrl={article.author.avatarUrl}
                        />
                      )
                    }
                    date={article.releaseDate}
                    className="peer-hover:[&>.heading-link]:underline peer-hover:[&>.heading-link]:text-base-black/80"
                  />
                </BlogCard>
              </div>
            ))}
            {featuresPreviously.map((article) => (
              <BlogCard key={article.title} className="flex-col gap-spacious">
                {article.imageUrl && (
                  <Link
                    href={localizedPath(locale, `/blog/${article.slug}`)}
                    className="peer"
                    data-gtm="article_click_feature_previously_image"
                  >
                    <BlogCard.Media className="relative w-full h-[16rem]">
                      <CloudinaryImage
                        publicId={article.id}
                        src={article.imageUrl}
                        alt="media"
                        className="aspect-square h-full w-full object-cover hover:scale-105 transition-transform"
                        fill
                        sizes="(max-width: 768px) calc(100vw - 3rem), (max-width: 1280px) 22rem, 28rem"
                        quality={30}
                      />
                    </BlogCard.Media>
                  </Link>
                )}
                <BlogCard.Content
                  category={
                    <Link
                      href={localizedPath(
                        locale,
                        `/category/${article.category}`
                      )}
                      data-gtm="article_click_feature_previously_category"
                    >
                      {article.category}
                    </Link>
                  }
                  heading={
                    <Link
                      href={localizedPath(locale, `/blog/${article.slug}`)}
                      className="heading-link"
                      data-gtm="article_click_feature_previously_heading"
                    >
                      <h2 className="text-heading-2 leading-heading-2 font-bold hover:text-base-black/80 hover:underline">
                        {article.title}
                      </h2>
                    </Link>
                  }
                  excerpt={article.excerpt ?? undefined}
                  avatar={
                    article.author && (
                      <AuthorAvatar
                        name={article.author.name}
                        avatarUrl={article.author.avatarUrl}
                      />
                    )
                  }
                  date={article.releaseDate}
                  className="peer-hover:[&>.heading-link]:underline peer-hover:[&>.heading-link]:text-base-black/80"
                />
              </BlogCard>
            ))}
          </div>
        </PageLayout.Content>
        <PageLayout.Aside colStart={10} colEnd={13}>
          <Sidebar />
        </PageLayout.Aside>
      </PageLayout.Row>
    </PageLayout>
  );
}
