import type { Metadata } from 'next';

import type { Locale } from '../i18n/settings';
import { getTranslationsForLocale } from '../i18n/translations';
import { getDefaultOgImageUrl } from '../infrastructure/di';
import { BLOG_SITE_NAME, getBlogSiteBaseUrl } from './siteMetadata';

const siteBaseUrl = getBlogSiteBaseUrl();

if (!process.env.BLOG_SITE_BASE_URL && process.env.NODE_ENV === 'production') {
  throw new Error(
    'BLOG_SITE_BASE_URL environment variable is required in production'
  );
}

export function createRootMetadata(locale: Locale): Metadata {
  const translations = getTranslationsForLocale(locale);

  return {
    metadataBase: new URL(siteBaseUrl),
    title: {
      default: BLOG_SITE_NAME,
      template: `%s | ${BLOG_SITE_NAME}`,
    },
    description: translations.site.description,
    alternates: {
      types: {
        'application/rss+xml': '/feed.xml',
      },
    },
    openGraph: {
      title: BLOG_SITE_NAME,
      description: translations.site.description,
      type: 'website',
      locale: 'ja_JP',
      siteName: BLOG_SITE_NAME,
      images: [{ url: getDefaultOgImageUrl(), width: 1200, height: 630 }],
    },
    twitter: {
      card: 'summary_large_image',
      title: BLOG_SITE_NAME,
      description: translations.site.description,
      images: [getDefaultOgImageUrl()],
    },
    icons: {
      icon: '/favicon.ico',
    },
  };
}
