import { DEFAULT_LOCALE, type Locale } from './settings';

// Routes carry no locale segment, so every request resolves to the default
// locale. This is the only module that reads the request locale.
export async function getLocale(): Promise<Locale> {
  return DEFAULT_LOCALE;
}
