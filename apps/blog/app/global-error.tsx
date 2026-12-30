'use client';

import { usePathname } from 'next/navigation';

import { ErrorContent } from '../components/error-content/ErrorContent';
import { I18nProvider } from '../i18n/I18nProvider';
import en from '../i18n/locales/en/translation.json';
import ja from '../i18n/locales/ja/translation.json';
import { DEFAULT_LOCALE, isLocale } from '../i18n/settings';

import './globals.css';

const translationsByLocale = { ja, en };

// This file replaces the root layout, so it supplies the provider itself
// from the client-safe locale files.
export default function GlobalError({
  error: _error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const [, firstSegment = ''] = (usePathname() ?? '').split('/');
  const locale = isLocale(firstSegment) ? firstSegment : DEFAULT_LOCALE;
  const translations = translationsByLocale[locale];

  return (
    <html lang={locale}>
      <body className="flex min-h-screen items-center justify-center bg-base-white text-base-black">
        <I18nProvider locale={locale} translations={translations}>
          <ErrorContent
            statusCode="500"
            title={translations.error.global.title}
            description={translations.error.global.description}
            error={_error}
            reset={reset}
          />
        </I18nProvider>
      </body>
    </html>
  );
}
