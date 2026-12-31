import { notFound } from 'next/navigation';

import { isPublishedLocale, type Locale } from './settings';

export async function resolvePageLocale(
  params: Promise<{ locale: string }>
): Promise<Locale> {
  const { locale } = await params;

  if (!isPublishedLocale(locale)) {
    notFound();
  }

  return locale;
}
