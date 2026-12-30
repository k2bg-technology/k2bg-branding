import type { Metadata } from 'next';

import { getLocale } from '../../i18n/requestLocale';
import { PUBLISHED_LOCALES } from '../../i18n/settings';
import { RootDocument } from '../RootDocument';
import { createRootMetadata } from '../rootMetadata';
import '../globals.css';

export function generateStaticParams() {
  return PUBLISHED_LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata(): Promise<Metadata> {
  return createRootMetadata(await getLocale());
}

// Never calls notFound(): the 404 page renders inside this layout.
export default async function LocaleLayout({
  children,
}: LayoutProps<'/[locale]'>) {
  return <RootDocument locale={await getLocale()}>{children}</RootDocument>;
}
