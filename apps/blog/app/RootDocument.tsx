import type { ReactNode } from 'react';

import { GoogleScripts } from '../components/google-scripts/GoogleScripts';
import { PageScrollArea } from '../components/page-scroll-area/PageScrollArea';
import { ReactQueryClientProvider } from '../components/react-query-client-provider/ReactQueryClientProvider';
import { Toaster } from '../components/toaster/Toaster';
import { I18nProvider } from '../i18n/I18nProvider';
import type { Locale } from '../i18n/settings';
import { getTranslationsForLocale } from '../i18n/translations';

interface Props {
  children: ReactNode;
  locale: Locale;
}

// The document that both root layouts render.
export function RootDocument({ children, locale }: Props) {
  return (
    <html lang={locale}>
      <body>
        <I18nProvider
          locale={locale}
          translations={getTranslationsForLocale(locale)}
        >
          <ReactQueryClientProvider>
            <PageScrollArea>
              {children}
              <Toaster />
            </PageScrollArea>
          </ReactQueryClientProvider>
        </I18nProvider>
      </body>
      <GoogleScripts />
    </html>
  );
}
