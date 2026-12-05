import type { Affiliate } from 'content-schema';

export const bundleAffiliateItems: Affiliate[] = [
  {
    id: '550e8400-e29b-41d4-a716-446655440201',
    type: 'TEXT',
    name: 'Sample text',
    targetUrl: 'https://example.com/text',
    provider: 'Sample provider',
  },
  {
    id: '550e8400-e29b-41d4-a716-446655440202',
    type: 'BANNER',
    name: 'Sample banner',
    targetUrl: 'https://example.com/banner',
    provider: 'Sample provider',
    image: { src: 'https://example.com/banner.png', width: 640, height: 120 },
  },
  {
    id: '550e8400-e29b-41d4-a716-446655440203',
    type: 'PRODUCT',
    name: 'Sample product',
    targetUrl: 'https://example.com/product',
    provider: 'Sample provider',
    providerColor: '#ABC',
    imageProvider: 'Sample images',
    image: { src: 'https://example.com/product.png', width: 240, height: 160 },
    subProviders: [
      '550e8400-e29b-41d4-a716-446655440205',
      '550e8400-e29b-41d4-a716-446655440204',
    ],
  },
  {
    id: '550e8400-e29b-41d4-a716-446655440204',
    type: 'SUB_PROVIDER',
    name: 'Fourth link',
    targetUrl: 'https://example.com/fourth',
    provider: 'Fourth provider',
    providerColor: '#456',
  },
  {
    id: '550e8400-e29b-41d4-a716-446655440205',
    type: 'SUB_PROVIDER',
    name: 'Fifth link',
    targetUrl: 'https://example.com/fifth',
    provider: 'Fifth provider',
    providerColor: '#123456',
  },
];
