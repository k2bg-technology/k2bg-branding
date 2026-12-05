import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Root } from './Root';

vi.mock('./AffiliateEmbed', () => ({
  AffiliateEmbed: ({ id }: { id: string }) => <span>Affiliate {id}</span>,
}));

vi.mock('./MediaEmbed', () => ({
  MediaEmbed: ({ id }: { id: string }) => <span>Media {id}</span>,
}));

describe('Root', () => {
  it.each([
    ['AFFILIATE_TEXT', 'Affiliate'],
    ['AFFILIATE_BANNER', 'Affiliate'],
    ['AFFILIATE_PRODUCT', 'Affiliate'],
    ['MEDIA_IMAGE', 'Media'],
    ['MEDIA_VIDEO', 'Media'],
    ['MEDIA_AUDIO', 'Media'],
  ])(
    'routes %s to its embed component and passes the ID',
    async (type, component) => {
      const sut = Root;
      const content = `::embed{id=example type=${type}}`;

      render(await sut({ content }));

      expect(screen.getByText(`${component} example`)).toBeInTheDocument();
    }
  );
});
