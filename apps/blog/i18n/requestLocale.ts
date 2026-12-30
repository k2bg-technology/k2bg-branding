import { locale } from 'next/root-params';

import { DEFAULT_LOCALE, isLocale, type Locale } from './settings';

// The only module that reads the request locale. Admin routes have no locale
// segment, and an unknown segment renders the default locale's 404 page.
export async function getLocale(): Promise<Locale> {
  // Generated types omit the param because the admin root layout maps to "/".
  const requestedLocale: string | undefined = await locale();

  return requestedLocale !== undefined && isLocale(requestedLocale)
    ? requestedLocale
    : DEFAULT_LOCALE;
}
