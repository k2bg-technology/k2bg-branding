'use client';

import { createContext, type ReactNode, use } from 'react';

import type { Locale } from './settings';
import type { Translations } from './types';

interface I18nContextValue {
  locale: Locale;
  translations: Translations;
}

const I18nContext = createContext<I18nContextValue | null>(null);

interface Props {
  children: ReactNode;
  locale: Locale;
  translations: Translations;
}

export function I18nProvider({ children, locale, translations }: Props) {
  return <I18nContext value={{ locale, translations }}>{children}</I18nContext>;
}

export function useLocale(): Locale {
  const value = use(I18nContext);

  if (value === null) {
    throw new Error('useLocale must be used within I18nProvider');
  }

  return value.locale;
}

export function useTranslations(): Translations {
  const value = use(I18nContext);

  if (value === null) {
    throw new Error('useTranslations must be used within I18nProvider');
  }

  return value.translations;
}
