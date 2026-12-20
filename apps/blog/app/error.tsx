'use client';

import { useEffect } from 'react';

import { ErrorContent } from '../components/error-content/ErrorContent';
import { useTranslations } from '../i18n/I18nProvider';

export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const translations = useTranslations();

  useEffect(() => {
    console.error('Unhandled error:', error, error.digest);
  }, [error]);

  return (
    <div className="min-h-screen flex items-center justify-center py-12">
      <ErrorContent
        statusCode="500"
        title={translations.error.page.title}
        description={translations.error.page.description}
        error={error}
        reset={reset}
      />
    </div>
  );
}
