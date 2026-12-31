import type { Metadata } from 'next';

import { PageLayout } from '../../../components/page-layout';
import { ScrollToTopButton } from '../../../components/scroll-to-top-button/ScrollToTopButton';
import { Sidebar } from '../../../components/sidebar/Sidebar';
import { formatMessage } from '../../../i18n/formatMessage';
import { localizedPath } from '../../../i18n/localizedPath';
import { resolvePageLocale } from '../../../i18n/resolvePageLocale';
import { getTranslations } from '../../../i18n/translations';
import { getDefaultOgImageUrl } from '../../../infrastructure/di';
import { BLOG_SITE_NAME } from '../../siteMetadata';

import { ContactForm } from './ContactForm';

const defaultOgImageUrl = getDefaultOgImageUrl();

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/contact'>): Promise<Metadata> {
  const locale = await resolvePageLocale(params);
  const translations = await getTranslations();
  const contactDescription = formatMessage(translations.contact.description, {
    siteName: BLOG_SITE_NAME,
  });

  return {
    title: translations.contact.title,
    description: contactDescription,
    alternates: {
      canonical: localizedPath(locale, '/contact'),
    },
    openGraph: {
      title: translations.contact.title,
      description: contactDescription,
      type: 'website',
      locale: 'ja_JP',
      url: localizedPath(locale, '/contact'),
      siteName: BLOG_SITE_NAME,
      images: [{ url: defaultOgImageUrl, width: 1200, height: 630 }],
    },
    twitter: {
      card: 'summary_large_image',
      title: translations.contact.title,
      description: contactDescription,
      images: [defaultOgImageUrl],
    },
  };
}

export default async function Page({ params }: PageProps<'/[locale]/contact'>) {
  await resolvePageLocale(params);
  const translations = await getTranslations();

  return (
    <PageLayout
      floatingActions={
        <PageLayout.FloatingActions>
          <ScrollToTopButton />
        </PageLayout.FloatingActions>
      }
    >
      <PageLayout.Row>
        <PageLayout.Content>
          <h1 className="text-heading-1 font-bold">
            {translations.contact.heading}
          </h1>
          <p className="mt-4 text-body-r-md leading-body-r-md text-base-black text-justify whitespace-pre-wrap">
            {translations.contact.introduction}
          </p>
          <ul className="mt-2 text-body-r-md leading-body-r-md text-base-black text-justify">
            <li>{translations.contact.notes.hours}</li>
            <li>{translations.contact.notes.availability}</li>
          </ul>
        </PageLayout.Content>
      </PageLayout.Row>
      <PageLayout.Row>
        <PageLayout.Content colStart={1} colEnd={10}>
          <ContactForm />
        </PageLayout.Content>
        <PageLayout.Aside colStart={10} colEnd={13}>
          <Sidebar />
        </PageLayout.Aside>
      </PageLayout.Row>
    </PageLayout>
  );
}
