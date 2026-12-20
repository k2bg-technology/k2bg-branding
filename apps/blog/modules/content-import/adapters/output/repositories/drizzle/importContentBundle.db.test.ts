import { afterEach, assert, beforeAll, describe, expect, it } from 'vitest';
import {
  affiliates,
  contentImports,
  media,
  posts,
} from '../../../../../../infrastructure/drizzle/schema';
import { contentBundleToAffiliates } from '../../../../../affiliate/adapters/input/content-bundle/mapper';
import { bundleAffiliateItems } from '../../../../../affiliate/adapters/shared/testing/bundleFixtures';
import { contentBundleToMedia } from '../../../../../media/adapters/input/content-bundle/mapper';
import { bundleMediaItems } from '../../../../../media/adapters/shared/testing/bundleFixtures';
import {
  getTestDb,
  truncateAllTables,
} from '../../../../../post/adapters/shared/testing/testDatabase';
import { ImageUrl, Title } from '../../../../../post/domain';
import { createPost } from '../../../../../post/use-cases/shared/testing/factories';
import type { ContentImportInput } from '../../../../use-cases/import-content-bundle/contentImportRepository';
import { ImportContentBundle } from '../../../../use-cases/import-content-bundle/useCase';
import { ImageUploadFailedError } from '../../../../use-cases/shared/errors';
import { DrizzleContentImportRepository } from './contentImportRepository';

describe('ImportContentBundle', () => {
  beforeAll(truncateAllTables);
  afterEach(truncateAllTables);

  it('keeps the stored bundle and audit history when an image upload fails', async () => {
    const database = getTestDb();
    const repository = new DrizzleContentImportRepository(database);
    const originalMedia = contentBundleToMedia(bundleMediaItems.slice(0, 1));
    const originalAffiliates = contentBundleToAffiliates(
      bundleAffiliateItems.slice(0, 1)
    );
    assert(originalMedia.success);
    assert(originalAffiliates.success);
    const bundle: Pick<
      ContentImportInput,
      'formatVersion' | 'locales' | 'authors'
    > = { formatVersion: 1, locales: ['ja'], authors: [] };
    await repository.replaceAll({
      ...bundle,
      commitSha: 'a'.repeat(40),
      posts: [createPost()],
      media: originalMedia.media,
      affiliates: originalAffiliates.affiliates,
    });
    const beforePosts = await database.select().from(posts);
    const beforeMedia = await database.select().from(media);
    const beforeAffiliates = await database.select().from(affiliates);
    const beforeImports = await database.select().from(contentImports);
    const sut = new ImportContentBundle(
      repository,
      {
        findImages: async () => new Map(),
        uploadImage: async () => {
          throw new Error('Image service unavailable');
        },
      },
      { warn: () => undefined, error: () => undefined },
      () => 0
    );
    const sourceUrl = 'https://example.com/replacement.jpg';
    const replacement = createPost({
      title: Title.create('Replacement title'),
      imageUrl: ImageUrl.create(sourceUrl),
    });
    const id = replacement.id.getValue();

    await expect(
      sut.execute(
        {
          ...bundle,
          commitSha: 'b'.repeat(40),
          posts: [replacement],
          media: [],
          affiliates: [],
          images: [{ id, sourceUrl, item: `posts/${id}`, field: 'heroImage' }],
        },
        { deadline: 50_000 }
      )
    ).rejects.toThrow(ImageUploadFailedError);

    expect(await database.select().from(posts)).toEqual(beforePosts);
    expect(await database.select().from(media)).toEqual(beforeMedia);
    expect(await database.select().from(affiliates)).toEqual(beforeAffiliates);
    expect(await database.select().from(contentImports)).toEqual(beforeImports);
  });
});
