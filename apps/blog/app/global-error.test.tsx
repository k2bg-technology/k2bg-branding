/** @vitest-environment node */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import GlobalError from './global-error';

const { usePathname } = vi.hoisted(() => ({
  usePathname: vi.fn<() => string | null>(),
}));

vi.mock('next/navigation', () => ({ usePathname }));

describe('GlobalError', () => {
  it.each([
    { pathname: '/en/blog', language: 'en', action: 'Reload' },
    { pathname: '/ja/blog', language: 'ja', action: '再読み込み' },
    { pathname: '/blog', language: 'ja', action: '再読み込み' },
    { pathname: null, language: 'ja', action: '再読み込み' },
  ])(
    'renders the error page in $language at $pathname',
    ({ pathname, language, action }) => {
      usePathname.mockReturnValue(pathname);

      const markup = renderToStaticMarkup(
        <GlobalError error={new Error('boom')} reset={vi.fn()} />
      );

      expect(markup).toContain(`<html lang="${language}">`);
      expect(markup).toContain(action);
    }
  );
});
