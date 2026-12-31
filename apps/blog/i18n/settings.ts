import { isLocale, Locale } from '../modules/shared/locale';

export {
  DEFAULT_LOCALE,
  isLocale,
  Locale,
} from '../modules/shared/locale';

export const PUBLISHED_LOCALES: readonly Locale[] = [Locale.JA];

export function isPublishedLocale(value: string): value is Locale {
  return isLocale(value) && PUBLISHED_LOCALES.includes(value);
}
