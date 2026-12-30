'use client';

import { useRouter } from 'next/navigation';
import { ErrorContent } from '../../components/error-content/ErrorContent';
import { useTranslations } from '../../i18n/I18nProvider';

export default function NotFound() {
  const router = useRouter();
  const translations = useTranslations();

  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-20 py-[30px]">
      <ErrorContent
        statusCode="404"
        title={translations.error.notFound.title}
        description={translations.error.notFound.description}
        reset={() => router.refresh()}
      />
    </div>
  );
}
