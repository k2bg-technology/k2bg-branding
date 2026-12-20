import { describe, expect, it, vi } from 'vitest';
import type { Logger } from '../../../post/use-cases/shared/logger';
import {
  ImageUploadFailedError,
  ImportDeadlineError,
  MissingImagesError,
} from '../shared/errors';
import type { ContentImportInput } from './contentImportRepository';
import {
  type ContentImage,
  ImageLookupTimeoutError,
  type ImageStore,
} from './imageStore';
import { ImportContentBundle } from './useCase';

const sourceUrl = 'https://example.com/image.png?version=2';
const sourceDigest =
  '5b7b6f54df000bdad7e606f3853a19f61c577ae6becadcab26a0db8b80706f79';
const deadline = 50_000;

function image(id: string, url: string | null = sourceUrl): ContentImage {
  return { id, sourceUrl: url, item: `posts/${id}`, field: 'heroImage' };
}

function setup(
  stored: ReadonlyMap<string, { sourceDigest: string | null }> = new Map()
) {
  const content: ContentImportInput = {
    commitSha: 'a'.repeat(40),
    formatVersion: 1,
    locales: ['ja'],
    posts: [],
    authors: [],
    media: [],
    affiliates: [],
  };
  const result = {
    upsertedCount: 0,
    unpublishedCount: 0,
    takenOverPostIds: [],
    mediaUpsertedCount: 0,
    mediaArchivedCount: 0,
    affiliateUpsertedCount: 0,
    affiliateArchivedCount: 0,
  };
  const repository = { replaceAll: vi.fn().mockResolvedValue(result) };
  const imageStore = {
    findImages: vi
      .fn<ImageStore['findImages']>()
      .mockImplementation(async (ids) => {
        return new Map(Array.from(stored).filter(([id]) => ids.includes(id)));
      }),
    uploadImage: vi
      .fn<ImageStore['uploadImage']>()
      .mockResolvedValue(undefined),
  };
  const logger = {
    warn: vi.fn<Logger['warn']>(),
    error: vi.fn<Logger['error']>(),
  };
  const now = vi.fn().mockReturnValue(0);
  const sut = new ImportContentBundle(repository, imageStore, logger, now);

  return { sut, imageStore, repository, logger, now, content, result };
}

describe('ImportContentBundle', () => {
  it('uploads missing or changed sources and assets without a digest before replacing content', async () => {
    const { sut, imageStore, repository, content, result } = setup(
      new Map([
        [
          'changed',
          {
            sourceDigest:
              '2c7d4d016c895032e4ae3d2c6a80303d32902ac1573b5a0f4f87bc6491c63094',
          },
        ],
        ['legacy', { sourceDigest: null }],
        ['unchanged', { sourceDigest }],
        ['existing-without-source', { sourceDigest: null }],
      ])
    );
    const images = [
      image('new'),
      image('changed'),
      image('legacy'),
      image('unchanged'),
      image('existing-without-source', null),
    ];

    const imported = await sut.execute({ ...content, images }, { deadline });

    expect(imported).toEqual(result);
    expect(imageStore.uploadImage.mock.calls).toEqual([
      ['new', sourceUrl, { timeoutMs: 15_000 }],
      ['changed', sourceUrl, { timeoutMs: 15_000 }],
      ['legacy', sourceUrl, { timeoutMs: 15_000 }],
    ]);
    expect(repository.replaceAll).toHaveBeenCalledExactlyOnceWith(content);
    expect(repository.replaceAll.mock.invocationCallOrder[0]).toBeGreaterThan(
      Math.max(...imageStore.uploadImage.mock.invocationCallOrder)
    );
  });

  it('rejects a missing asset without a source before uploading or replacing content', async () => {
    const { sut, imageStore, repository, content } = setup();
    const images = [image('new'), image('missing', null)];

    const attempt = sut.execute({ ...content, images }, { deadline });

    await expect(attempt).rejects.toThrow(MissingImagesError);
    await expect(attempt).rejects.toMatchObject({
      issues: [{ item: 'posts/missing', field: 'heroImage' }],
    });
    expect(imageStore.uploadImage).not.toHaveBeenCalled();
    expect(repository.replaceAll).not.toHaveBeenCalled();
  });

  it('reports upload failures even when the deadline prevents more uploads', async () => {
    const { sut, imageStore, repository, logger, now, content } = setup();
    const images = [
      image('hero'),
      image('second'),
      image('third'),
      { ...image('banner'), item: 'affiliates/banner', field: 'image.src' },
      image('fifth'),
    ];
    const finishEarlyUploads = Promise.withResolvers<void>();
    const finishFinalUpload = Promise.withResolvers<void>();
    const uploadsStarted = Promise.withResolvers<void>();
    const firstFailureLogged = Promise.withResolvers<void>();
    logger.error.mockImplementationOnce(() => firstFailureLogged.resolve());
    imageStore.uploadImage.mockImplementation(async (id) => {
      if (id === 'banner') {
        uploadsStarted.resolve();
        return finishFinalUpload.promise;
      }
      await finishEarlyUploads.promise;
      if (id === 'hero') throw new Error('Hero upload rejected');
    });

    const attempt = sut.execute({ ...content, images }, { deadline });
    const failure = expect(attempt).rejects.toThrow(ImageUploadFailedError);
    await uploadsStarted.promise;
    now.mockReturnValue(20_001);
    finishEarlyUploads.resolve();
    await firstFailureLogged.promise;
    finishFinalUpload.reject(new Error('Banner upload rejected'));

    await failure;
    await expect(attempt).rejects.toMatchObject({
      issues: [
        { item: 'posts/hero', field: 'heroImage' },
        { item: 'affiliates/banner', field: 'image.src' },
      ],
    });
    expect(logger.error.mock.calls.map(([context]) => context.imageId)).toEqual(
      ['hero', 'banner']
    );
    expect(repository.replaceAll).not.toHaveBeenCalled();
  });

  it('awaits four in-flight uploads and retries only the images left after the deadline', async () => {
    const stored = new Map<string, { sourceDigest: string }>();
    const { sut, imageStore, repository, now, content } = setup(stored);
    const images = ['first', 'second', 'third', 'fourth', 'fifth'].map((id) =>
      image(id)
    );
    const finishUploads = Promise.withResolvers<void>();
    const uploadsStarted = Promise.withResolvers<void>();
    imageStore.uploadImage.mockImplementation(async (id) => {
      if (id === 'fourth') uploadsStarted.resolve();
      await finishUploads.promise;
      stored.set(id, { sourceDigest });
    });

    const firstAttempt = sut.execute({ ...content, images }, { deadline });
    const deadlineReached = expect(firstAttempt).rejects.toMatchObject({
      name: 'ImportDeadlineError',
      remainingCount: 1,
    });
    await uploadsStarted.promise;
    now.mockReturnValue(20_001);
    finishUploads.resolve();
    await deadlineReached;
    const uploadedOnFirstAttempt = Array.from(stored.keys());
    const writesOnFirstAttempt = repository.replaceAll.mock.calls.length;
    imageStore.uploadImage.mockClear();
    await sut.execute({ ...content, images }, { deadline: 70_001 });

    expect(uploadedOnFirstAttempt).toEqual([
      'first',
      'second',
      'third',
      'fourth',
    ]);
    expect(writesOnFirstAttempt).toBe(0);
    expect(imageStore.uploadImage).toHaveBeenCalledExactlyOnceWith(
      'fifth',
      sourceUrl,
      { timeoutMs: 15_000 }
    );
    expect(repository.replaceAll).toHaveBeenCalledExactlyOnceWith(content);
  });

  it('does not enter the database without the full reserve after the lookup', async () => {
    const { sut, imageStore, repository, now, content } = setup();
    imageStore.findImages.mockImplementation(async () => {
      now.mockReturnValue(35_001);
      return new Map([['existing', { sourceDigest }]]);
    });

    const attempt = sut.execute(
      { ...content, images: [image('existing')] },
      { deadline }
    );

    await expect(attempt).rejects.toThrow(ImportDeadlineError);
    expect(repository.replaceAll).not.toHaveBeenCalled();
  });

  it('reports a lookup timeout as a deadline without replacing any content', async () => {
    const { sut, imageStore, repository, now, content } = setup();
    const timeout = new ImageLookupTimeoutError();
    imageStore.findImages.mockRejectedValue(timeout);
    now.mockReturnValue(30_000);

    const attempt = sut.execute(
      { ...content, images: [image('new')] },
      { deadline }
    );

    await expect(attempt).rejects.toThrow(ImportDeadlineError);
    await expect(attempt).rejects.toHaveProperty('cause', timeout);
    expect(imageStore.findImages).toHaveBeenCalledWith(['new'], {
      timeoutMs: 5_000,
    });
    expect(repository.replaceAll).not.toHaveBeenCalled();
  });

  it('does not start lookup when there is no budget beyond the database reserve', async () => {
    const { sut, imageStore, repository, now, content } = setup();
    now.mockReturnValue(35_000);

    const attempt = sut.execute(
      { ...content, images: [image('new')] },
      { deadline }
    );

    await expect(attempt).rejects.toThrow(ImportDeadlineError);
    expect(imageStore.findImages).not.toHaveBeenCalled();
    expect(repository.replaceAll).not.toHaveBeenCalled();
  });
});
