import { afterEach, assert, beforeAll, describe, expect, it } from 'vitest';
import {
  getTestDb,
  truncateAllTables,
} from '../../../../../post/adapters/shared/testing/testDatabase';
import { MediaId } from '../../../../domain';
import { toMediaOutput } from '../../../../use-cases/shared';
import { contentBundleToMedia } from '../../../input/content-bundle/mapper';
import { bundleMediaItems } from '../../../shared/testing/bundleFixtures';
import { DrizzleMediaRepository } from './mediaRepository';
import { replaceMarkdownMedia } from './replaceMarkdownMedia';

describe('DrizzleMediaRepository', () => {
  beforeAll(truncateAllTables);
  afterEach(truncateAllTables);

  it('round-trips images and videos through lookup', async () => {
    const database = getTestDb();
    const mapped = contentBundleToMedia(bundleMediaItems);
    assert(mapped.success);
    await database.transaction((transaction) =>
      replaceMarkdownMedia(transaction, mapped.media)
    );
    const sut = new DrizzleMediaRepository(database);

    const image = await sut.lookup(
      MediaId.create('550e8400-e29b-41d4-a716-446655440101')
    );
    const video = await sut.lookup(
      MediaId.create('550e8400-e29b-41d4-a716-446655440102')
    );

    assert(image.status === 'active');
    assert(video.status === 'active');
    expect(toMediaOutput(image.media)).toEqual({
      id: '550e8400-e29b-41d4-a716-446655440101',
      type: 'IMAGE',
      name: 'Sample image',
      sourceFile: 'https://example.com/image.png',
      sourceUrl: null,
      targetUrl: null,
      width: 640,
      height: 480,
      extension: 'png',
      effectiveSource: 'https://example.com/image.png',
    });
    expect(toMediaOutput(video.media)).toEqual({
      id: '550e8400-e29b-41d4-a716-446655440102',
      type: 'VIDEO',
      name: 'Sample video',
      sourceFile: null,
      sourceUrl: 'https://example.com/video.mp4',
      targetUrl: 'https://example.com/video',
      width: 1920,
      height: 1080,
      extension: 'mp4',
      effectiveSource: 'https://example.com/video.mp4',
    });
  });

  it('distinguishes an archived ID from a missing ID', async () => {
    const database = getTestDb();
    const mapped = contentBundleToMedia(bundleMediaItems);
    assert(mapped.success);
    await database.transaction((transaction) =>
      replaceMarkdownMedia(transaction, mapped.media)
    );
    await database.transaction((transaction) =>
      replaceMarkdownMedia(transaction, [])
    );
    const sut = new DrizzleMediaRepository(database);

    const archived = await sut.lookup(
      MediaId.create('550e8400-e29b-41d4-a716-446655440101')
    );
    const missing = await sut.lookup(
      MediaId.create('550e8400-e29b-41d4-a716-446655440199')
    );

    expect(archived).toEqual({ status: 'archived' });
    expect(missing).toEqual({ status: 'absent' });
  });
});
