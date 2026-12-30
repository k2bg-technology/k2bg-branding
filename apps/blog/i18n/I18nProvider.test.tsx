import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { I18nProvider, useLocale, useTranslations } from './I18nProvider';
import en from './locales/en/translation.json';

describe('useLocale', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns the locale given to the provider', () => {
    const wrapper = ({ children }: { children: ReactNode }) => (
      <I18nProvider locale="en" translations={en}>
        {children}
      </I18nProvider>
    );

    const { result } = renderHook(() => useLocale(), { wrapper });

    expect(result.current).toBe('en');
  });

  it('throws when no provider is mounted', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    expect(() => renderHook(() => useLocale())).toThrow(
      'useLocale must be used within I18nProvider'
    );
  });
});

describe('useTranslations', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns the translations given to the provider', () => {
    const wrapper = ({ children }: { children: ReactNode }) => (
      <I18nProvider locale="en" translations={en}>
        {children}
      </I18nProvider>
    );

    const { result } = renderHook(() => useTranslations(), { wrapper });

    expect(result.current.scrollToTop.label).toBe('Back to top');
  });

  it('throws when no provider is mounted', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    expect(() => renderHook(() => useTranslations())).toThrow(
      'useTranslations must be used within I18nProvider'
    );
  });
});
