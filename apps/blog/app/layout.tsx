import type { Metadata } from 'next';
import { GoogleScripts } from '../components/google-scripts/GoogleScripts';
import { PageScrollArea } from '../components/page-scroll-area/PageScrollArea';
import { ReactQueryClientProvider } from '../components/react-query-client-provider/ReactQueryClientProvider';
import { Toaster } from '../components/toaster/Toaster';
import { I18nProvider } from '../i18n/I18nProvider';
import { getLocale } from '../i18n/requestLocale';
import {
  getTranslations,
  getTranslationsForLocale,
} from '../i18n/translations';
import { getDefaultOgImageUrl } from '../infrastructure/di';
import { BLOG_SITE_NAME, getBlogSiteBaseUrl } from './siteMetadata';
import './globals.css';

const siteBaseUrl = getBlogSiteBaseUrl();

if (!process.env.BLOG_SITE_BASE_URL && process.env.NODE_ENV === 'production') {
  throw new Error(
    'BLOG_SITE_BASE_URL environment variable is required in production'
  );
}

export async function generateMetadata(): Promise<Metadata> {
  const translations = await getTranslations();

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

export default async function RootLayout({ children }: LayoutProps<'/'>) {
  const locale = await getLocale();
  const translations = getTranslationsForLocale(locale);

  return (
    <html lang="ja">
      <body>
        <I18nProvider locale={locale} translations={translations}>
          <ReactQueryClientProvider>
            <PageScrollArea>
              {children}
              <Toaster />
            </PageScrollArea>
          </ReactQueryClientProvider>
        </I18nProvider>
      </body>
      <GoogleScripts />
    </html>
  );
}
