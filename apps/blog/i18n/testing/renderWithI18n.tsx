import { type RenderResult, render } from '@testing-library/react';
import type { ReactElement, ReactNode } from 'react';

import { I18nProvider } from '../I18nProvider';
import ja from '../locales/ja/translation.json';
import { DEFAULT_LOCALE } from '../settings';

function JapaneseI18nProvider({ children }: { children: ReactNode }) {
  return (
    <I18nProvider locale={DEFAULT_LOCALE} translations={ja}>
      {children}
    </I18nProvider>
  );
}

export function renderWithI18n(ui: ReactElement): RenderResult {
  return render(ui, { wrapper: JapaneseI18nProvider });
}
