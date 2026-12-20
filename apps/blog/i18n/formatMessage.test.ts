import { describe, expect, it } from 'vitest';

import { formatMessage } from './formatMessage';

describe('formatMessage', () => {
  it('replaces each placeholder with its value', () => {
    const template = '{siteName} allows {max} characters';

    const result = formatMessage(template, { siteName: 'Example', max: 1000 });

    expect(result).toBe('Example allows 1000 characters');
  });

  it('replaces every occurrence of a repeated placeholder', () => {
    const template = '{name} and {name} again';

    const result = formatMessage(template, { name: 'Example' });

    expect(result).toBe('Example and Example again');
  });

  it('keeps a placeholder without a supplied value as written', () => {
    const template = 'Hello {name}, welcome to {siteName}';

    const result = formatMessage(template, { siteName: 'Example' });

    expect(result).toBe('Hello {name}, welcome to Example');
  });
});
