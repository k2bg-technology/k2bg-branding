import type { Preview } from '@storybook/nextjs';

import { I18nProvider } from '../i18n/I18nProvider';
import ja from '../i18n/locales/ja/translation.json';
import { DEFAULT_LOCALE } from '../i18n/settings';

import '../app/globals.css';

const preview: Preview = {
  decorators: [
    (Story) => (
      <I18nProvider locale={DEFAULT_LOCALE} translations={ja}>
        <Story />
      </I18nProvider>
    ),
  ],
  parameters: {
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
    nextjs: {
      appDirectory: true,
    },
  },
};

export default preview;
