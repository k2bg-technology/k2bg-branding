import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { I18nProvider } from '../../i18n/I18nProvider';
import en from '../../i18n/locales/en/translation.json';

import { Search } from './Search';

const { replace } = vi.hoisted(() => ({ replace: vi.fn() }));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace }),
  useSearchParams: () => new URLSearchParams(),
}));

describe('Search', () => {
  it('navigates to the search page of the current locale', async () => {
    const user = userEvent.setup();
    render(
      <I18nProvider locale="en" translations={en}>
        <Search />
      </I18nProvider>
    );

    await user.type(screen.getByRole('searchbox'), 'react');

    await waitFor(() =>
      expect(replace).toHaveBeenCalledWith('/en/search?page=1&query=react')
    );
  });
});
