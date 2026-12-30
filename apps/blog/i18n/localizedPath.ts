import { DEFAULT_LOCALE, type Locale } from './settings';

// The default locale has no prefix in public URLs.
export function localizedPath(locale: Locale, path: string): string {
  if (locale === DEFAULT_LOCALE) {
    return path;
  }

  return path === '/' ? `/${locale}` : `/${locale}${path}`;
}
