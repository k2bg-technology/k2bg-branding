import 'server-only';

import en from './locales/en/translation.json';
import ja from './locales/ja/translation.json';
import { getLocale } from './requestLocale';
import type { Locale } from './settings';
import type { Translations } from './types';

// Each file is checked against the other's shape, so a key present in only
// one locale fails typecheck.
const translationsByLocale: Record<Locale, Translations> = {
  ja: ja satisfies typeof en,
  en: en satisfies typeof ja,
};

export function getTranslationsForLocale(locale: Locale): Translations {
  return translationsByLocale[locale];
}

export async function getTranslations(): Promise<Translations> {
  return getTranslationsForLocale(await getLocale());
}
