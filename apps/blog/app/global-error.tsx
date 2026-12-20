'use client';

import { ErrorContent } from '../components/error-content/ErrorContent';
import { I18nProvider } from '../i18n/I18nProvider';
import ja from '../i18n/locales/ja/translation.json';
import { DEFAULT_LOCALE } from '../i18n/settings';

import './globals.css';

// This file replaces the root layout, so it supplies the provider itself
// from the client-safe locale file.
export default function GlobalError({
  error: _error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="ja">
      <body className="flex min-h-screen items-center justify-center bg-base-white text-base-black">
        <I18nProvider locale={DEFAULT_LOCALE} translations={ja}>
          <ErrorContent
            statusCode="500"
            title={ja.error.global.title}
            description={ja.error.global.description}
            error={_error}
            reset={reset}
          />
        </I18nProvider>
      </body>
    </html>
  );
}
