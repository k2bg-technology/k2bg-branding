import { DEFAULT_LOCALE, type Locale } from '../settings';

// Vitest and Storybook resolve `i18n/requestLocale` to this module, because
// the request locale exists only inside a Next.js request.
export async function getLocale(): Promise<Locale> {
  return DEFAULT_LOCALE;
}
