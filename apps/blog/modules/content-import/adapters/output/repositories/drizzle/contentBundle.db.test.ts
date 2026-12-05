import { type ContentBundle, validateContentBundle } from 'content-schema';
import { afterEach, assert, beforeAll, describe, expect, it } from 'vitest';
import { DrizzleAffiliateRepository } from '../../../../../affiliate/adapters/output/repositories/drizzle/affiliateRepository';
import { FallbackAffiliateRepository } from '../../../../../affiliate/adapters/output/repositories/fallback/affiliateRepository';
import { bundleAffiliateItems } from '../../../../../affiliate/adapters/shared/testing/bundleFixtures';
import {
  FetchAffiliate,
  FetchAffiliatesByIds,
} from '../../../../../affiliate/use-cases/query';
import { DrizzleMediaRepository } from '../../../../../media/adapters/output/repositories/drizzle/mediaRepository';
import { FallbackMediaRepository } from '../../../../../media/adapters/output/repositories/fallback/mediaRepository';
import { bundleMediaItems } from '../../../../../media/adapters/shared/testing/bundleFixtures';
import { FetchMedia } from '../../../../../media/use-cases';
import {
  getTestDb,
  truncateAllTables,
} from '../../../../../post/adapters/shared/testing/testDatabase';
import { ImportContentBundle } from '../../../../use-cases/import-content-bundle/useCase';
import { mapContentBundle } from '../../../input/content-bundle/mapper';
import { DrizzleContentImportRepository } from './contentImportRepository';

async function unexpectedNotionLookup(): Promise<never> {
  throw new Error('Unexpected Notion lookup');
}

describe('Markdown bundle embeds', () => {
  beforeAll(truncateAllTables);
  afterEach(truncateAllTables);

  it('imports all five embed types and reads them from the database through the fetch use cases', async () => {
    const bundle: ContentBundle = {
      formatVersion: 1,
      locale: 'ja',
      posts: [
        {
          id: '550e8400-e29b-41d4-a716-446655440000',
          title: 'Embed examples',
          type: 'ARTICLE',
          status: 'PUBLISHED',
          slug: 'embed-examples',
          excerpt: '',
          category: 'ENGINEERING',
          tags: [],
          releaseDate: '2024-01-01',
          revisionDate: '2024-01-01',
          content: [
            '::embed{id=550e8400-e29b-41d4-a716-446655440101 type=MEDIA_IMAGE}',
            '::embed{id=550e8400-e29b-41d4-a716-446655440102 type=MEDIA_VIDEO}',
            '::embed{id=550e8400-e29b-41d4-a716-446655440201 type=AFFILIATE_TEXT}',
            '::embed{id=550e8400-e29b-41d4-a716-446655440202 type=AFFILIATE_BANNER}',
            '::embed{id=550e8400-e29b-41d4-a716-446655440203 type=AFFILIATE_PRODUCT}',
          ].join('\n'),
          createdAt: '2024-01-01T00:00:00Z',
          updatedAt: '2024-01-01T00:00:00Z',
        },
      ],
      pages: [],
      authors: {},
      media: bundleMediaItems,
      affiliates: bundleAffiliateItems,
    };
    const database = getTestDb();
    const importer = new ImportContentBundle(
      new DrizzleContentImportRepository(database),
      {
        findImages: async () =>
          new Map([
            ['550e8400-e29b-41d4-a716-446655440000', { sourceDigest: null }],
          ]),
        uploadImage: async () => undefined,
      },
      {
        warn: () => undefined,
        error: () => undefined,
      },
      () => 0
    );
    const mediaRepository = new FallbackMediaRepository(
      new DrizzleMediaRepository(database),
      {
        findById: unexpectedNotionLookup,
      }
    );
    const affiliateRepository = new FallbackAffiliateRepository(
      new DrizzleAffiliateRepository(database),
      {
        findById: unexpectedNotionLookup,
        findByIds: unexpectedNotionLookup,
      }
    );
    const fetchMedia = new FetchMedia(mediaRepository);
    const fetchAffiliate = new FetchAffiliate(affiliateRepository);
    const fetchAffiliatesByIds = new FetchAffiliatesByIds(affiliateRepository);

    const validation = validateContentBundle(bundle);
    assert(validation.success);
    const mapped = mapContentBundle(validation.bundle);
    assert(mapped.success);
    const result = await importer.execute(
      {
        commitSha: 'a'.repeat(40),
        formatVersion: validation.bundle.formatVersion,
        locale: validation.bundle.locale,
        ...mapped.content,
        images: mapped.images,
      },
      { deadline: 50_000 }
    );
    const { media: image } = await fetchMedia.execute({
      id: '550e8400-e29b-41d4-a716-446655440101',
    });
    const { media: video } = await fetchMedia.execute({
      id: '550e8400-e29b-41d4-a716-446655440102',
    });
    const { affiliate: text } = await fetchAffiliate.execute({
      id: '550e8400-e29b-41d4-a716-446655440201',
    });
    const { affiliate: banner } = await fetchAffiliate.execute({
      id: '550e8400-e29b-41d4-a716-446655440202',
    });
    const { affiliate: product } = await fetchAffiliate.execute({
      id: '550e8400-e29b-41d4-a716-446655440203',
    });
    assert(product.type === 'PRODUCT');
    const { affiliates: subProviders } = await fetchAffiliatesByIds.execute({
      ids: product.subProviderIds,
    });

    expect(result).toMatchObject({
      upsertedCount: 1,
      mediaUpsertedCount: 2,
      affiliateUpsertedCount: 5,
    });
    expect(image).toMatchObject({
      type: 'IMAGE',
      effectiveSource: 'https://example.com/image.png',
    });
    expect(video).toMatchObject({
      type: 'VIDEO',
      effectiveSource: 'https://example.com/video.mp4',
    });
    expect(text).toMatchObject({
      type: 'TEXT',
      targetUrl: 'https://example.com/text',
    });
    expect(banner).toMatchObject({
      type: 'BANNER',
      imageSourceUrl: 'https://example.com/banner.png',
    });
    expect(product).toMatchObject({
      type: 'PRODUCT',
      imageSourceUrl: 'https://example.com/product.png',
      subProviderIds: [
        '550e8400-e29b-41d4-a716-446655440205',
        '550e8400-e29b-41d4-a716-446655440204',
      ],
    });
    expect(
      subProviders.get('550e8400-e29b-41d4-a716-446655440205')
    ).toMatchObject({ type: 'SUB_PROVIDER', provider: 'Fifth provider' });
    expect(
      subProviders.get('550e8400-e29b-41d4-a716-446655440204')
    ).toMatchObject({ type: 'SUB_PROVIDER', provider: 'Fourth provider' });
  });
});
