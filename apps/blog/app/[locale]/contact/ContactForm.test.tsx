import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { I18nProvider } from '../../../i18n/I18nProvider';
import en from '../../../i18n/locales/en/translation.json';

import { ContactForm } from './ContactForm';
import { contactFormAction } from './contactFormAction';

vi.mock('./contactFormAction', () => ({
  contactFormAction: vi.fn().mockResolvedValue(null),
}));

vi.mock('@hcaptcha/react-hcaptcha', () => ({
  default: ({ onVerify }: { onVerify: (token: string) => void }) => (
    <button type="button" onClick={() => onVerify('valid-token')}>
      Solve captcha
    </button>
  ),
}));

describe('ContactForm', () => {
  it('submits the locale of the page with the entered values', async () => {
    const user = userEvent.setup();
    render(
      <QueryClientProvider client={new QueryClient()}>
        <I18nProvider locale="en" translations={en}>
          <ContactForm />
        </I18nProvider>
      </QueryClientProvider>
    );

    await user.type(screen.getByLabelText('Name'), 'John Doe');
    await user.type(screen.getByLabelText('Email'), 'john@example.com');
    await user.type(screen.getByLabelText('Message'), 'Test message');
    await user.click(screen.getByRole('button', { name: 'Solve captcha' }));
    await user.click(screen.getByRole('button', { name: 'Send' }));

    await waitFor(() => {
      expect(vi.mocked(contactFormAction).mock.calls[0]?.[0]).toEqual({
        name: 'John Doe',
        email: 'john@example.com',
        message: 'Test message',
        locale: 'en',
        token: 'valid-token',
      });
    });
  });
});
