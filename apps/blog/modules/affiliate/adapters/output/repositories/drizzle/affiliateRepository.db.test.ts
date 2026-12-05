import { afterEach, assert, beforeAll, describe, expect, it } from 'vitest';
import {
  getTestDb,
  truncateAllTables,
} from '../../../../../post/adapters/shared/testing/testDatabase';
import { AffiliateId } from '../../../../domain';
import { toAffiliateOutput } from '../../../../use-cases/shared';
import { contentBundleToAffiliates } from '../../../input/content-bundle/mapper';
import { bundleAffiliateItems } from '../../../shared/testing/bundleFixtures';
import { DrizzleAffiliateRepository } from './affiliateRepository';
import { replaceMarkdownAffiliates } from './replaceMarkdownAffiliates';

describe('DrizzleAffiliateRepository', () => {
  beforeAll(truncateAllTables);
  afterEach(truncateAllTables);

  it('round-trips all affiliate types with the product sub-provider order', async () => {
    const database = getTestDb();
    const mapped = contentBundleToAffiliates(bundleAffiliateItems);
    assert(mapped.success);
    await database.transaction((transaction) =>
      replaceMarkdownAffiliates(transaction, mapped.affiliates)
    );
    const sut = new DrizzleAffiliateRepository(database);

    const { active, archivedIds } = await sut.lookupByIds([
      AffiliateId.create('550e8400-e29b-41d4-a716-446655440201'),
      AffiliateId.create('550e8400-e29b-41d4-a716-446655440202'),
      AffiliateId.create('550e8400-e29b-41d4-a716-446655440203'),
      AffiliateId.create('550e8400-e29b-41d4-a716-446655440204'),
    ]);

    expect(archivedIds.size).toBe(0);
    expect(
      new Map(
        Array.from(active, ([id, affiliate]) => [
          id,
          toAffiliateOutput(affiliate),
        ])
      )
    ).toEqual(
      new Map([
        [
          '550e8400-e29b-41d4-a716-446655440201',
          {
            id: '550e8400-e29b-41d4-a716-446655440201',
            type: 'TEXT',
            name: 'Sample text',
            targetUrl: 'https://example.com/text',
            provider: 'Sample provider',
          },
        ],
        [
          '550e8400-e29b-41d4-a716-446655440202',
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
        ],
        [
          '550e8400-e29b-41d4-a716-446655440203',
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
        ],
        [
          '550e8400-e29b-41d4-a716-446655440204',
          {
            id: '550e8400-e29b-41d4-a716-446655440204',
            type: 'SUB_PROVIDER',
            name: 'Fourth link',
            targetUrl: 'https://example.com/fourth',
            provider: 'Fourth provider',
            providerColor: '#456',
          },
        ],
      ])
    );
  });

  it('distinguishes an archived ID from a missing ID', async () => {
    const database = getTestDb();
    const mapped = contentBundleToAffiliates(bundleAffiliateItems);
    assert(mapped.success);
    await database.transaction((transaction) =>
      replaceMarkdownAffiliates(transaction, mapped.affiliates)
    );
    await database.transaction((transaction) =>
      replaceMarkdownAffiliates(transaction, [])
    );
    const sut = new DrizzleAffiliateRepository(database);

    const lookup = await sut.lookupByIds([
      AffiliateId.create('550e8400-e29b-41d4-a716-446655440201'),
      AffiliateId.create('550e8400-e29b-41d4-a716-446655440299'),
    ]);

    expect(lookup).toEqual({
      active: new Map(),
      archivedIds: new Set(['550e8400-e29b-41d4-a716-446655440201']),
    });
  });
});
