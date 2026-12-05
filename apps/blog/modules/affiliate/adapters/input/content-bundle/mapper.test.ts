import { assert, describe, expect, it } from 'vitest';
import { toAffiliateOutput } from '../../../use-cases/shared';
import { bundleAffiliateItems } from '../../shared/testing/bundleFixtures';
import { contentBundleToAffiliates } from './mapper';

describe('contentBundleToAffiliates', () => {
  it('maps each affiliate type and keeps the product sub-provider order', () => {
    const sut = contentBundleToAffiliates;

    const result = sut(bundleAffiliateItems);

    assert(result.success);
    expect(result.affiliates.map(toAffiliateOutput)).toEqual([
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
        imageSourceUrl: 'https://example.com/banner.png',
        imageWidth: 640,
        imageHeight: 120,
      },
      {
        id: '550e8400-e29b-41d4-a716-446655440203',
        type: 'PRODUCT',
        name: 'Sample product',
        targetUrl: 'https://example.com/product',
        provider: 'Sample provider',
        providerColor: '#abc',
        imageProvider: 'Sample images',
        imageSourceUrl: 'https://example.com/product.png',
        imageWidth: 240,
        imageHeight: 160,
        subProviderIds: [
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
    ]);
  });

  it('reports domain violations for each invalid affiliate item', () => {
    const sut = contentBundleToAffiliates;
    const items = [
      { ...bundleAffiliateItems[0], name: ' ' },
      { ...bundleAffiliateItems[1], name: 'a'.repeat(201) },
    ];

    const result = sut(items);

    expect(result).toEqual({
      success: false,
      issues: [
        {
          item: 'affiliates/550e8400-e29b-41d4-a716-446655440201',
          field: '',
          message: 'Name cannot be empty',
        },
        {
          item: 'affiliates/550e8400-e29b-41d4-a716-446655440202',
          field: '',
          message: 'Name cannot exceed 200 characters',
        },
      ],
    });
  });
});
