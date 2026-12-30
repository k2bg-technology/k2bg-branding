import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { I18nProvider } from '../../i18n/I18nProvider';
import en from '../../i18n/locales/en/translation.json';

import { ErrorContent } from './ErrorContent';

describe('ErrorContent', () => {
  it('links to the home page of the current locale', () => {
    render(
      <I18nProvider locale="en" translations={en}>
        <ErrorContent
          statusCode="404"
          title="Not found"
          description="The page does not exist."
          reset={() => undefined}
        />
      </I18nProvider>
    );

    expect(screen.getByRole('link')).toHaveAttribute('href', '/en');
  });
});
