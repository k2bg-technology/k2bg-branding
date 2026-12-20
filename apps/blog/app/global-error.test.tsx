/** @vitest-environment node */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import GlobalError from './global-error';

describe('GlobalError', () => {
  it('renders the error actions without the root layout provider', () => {
    const markup = renderToStaticMarkup(
      <GlobalError error={new Error('boom')} reset={vi.fn()} />
    );

    expect(markup).toContain('再読み込み');
    expect(markup).toContain('ホームに戻る');
  });
});
