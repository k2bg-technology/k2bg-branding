import { describe, expect, it, vi } from 'vitest';
import { type Logger, SyncError } from '../../shared';
import type {
  ExternalImageSource,
  ImageSourceRecord,
} from './externalImageSource';
import type { FileOwnedImageIdSource } from './fileOwnedImageIdSource';
import type { ImageRepository } from './imageRepository';
import { SyncHeroImages } from './useCase';

describe('SyncHeroImages', () => {
  const createMockImageSource = (
    images: ImageSourceRecord[] = []
  ): ExternalImageSource => ({
    fetchImageSources: vi.fn().mockResolvedValue(images),
  });

  const createMockImageRepository = (
    overrides: Partial<ImageRepository> = {}
  ): ImageRepository => ({
    uploadImage: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  });

  const createImageRecords = (count: number): ImageSourceRecord[] =>
    Array.from({ length: count }, (_, i) => ({
      id: `image-${i}`,
      url: `https://example.com/image-${i}.jpg`,
    }));

  const createMockLogger = (): Logger => ({
    error: vi.fn(),
    warn: vi.fn(),
  });

  const createSut = (
    imageSources: ExternalImageSource[],
    imageRepository: ImageRepository,
    fileOwnedImageIds: FileOwnedImageIdSource = {
      fetchFileOwnedImageIds: async () => [],
    }
  ) =>
    new SyncHeroImages(
      imageSources,
      imageRepository,
      fileOwnedImageIds,
      createMockLogger()
    );

  const createRecordingImageRepository = (
    uploads: Map<string, string>
  ): ImageRepository => ({
    uploadImage: async (id, url) => {
      uploads.set(id, url);
    },
  });

  describe('execute', () => {
    it('collects and uploads images from all sources', async () => {
      const source1 = createMockImageSource(createImageRecords(2));
      const source2 = createMockImageSource(createImageRecords(3));
      const imageRepository = createMockImageRepository();
      const sut = createSut([source1, source2], imageRepository);

      const result = await sut.execute();

      expect(result.count).toBe(5);
      expect(result.uploadedImages).toHaveLength(5);
    });

    it('calls uploadImage for each image', async () => {
      const images = createImageRecords(2);
      const source = createMockImageSource(images);
      const uploadImage = vi.fn().mockResolvedValue(undefined);
      const imageRepository = createMockImageRepository({ uploadImage });
      const sut = createSut([source], imageRepository);

      await sut.execute();

      expect(uploadImage).toHaveBeenCalledTimes(2);
      expect(uploadImage).toHaveBeenCalledWith(images[0].id, images[0].url);
      expect(uploadImage).toHaveBeenCalledWith(images[1].id, images[1].url);
    });

    it('skips file-owned images and reports only uploads of non-owned images', async () => {
      const source = createMockImageSource(createImageRecords(2));
      const uploads = new Map<string, string>();
      const sut = createSut([source], createRecordingImageRepository(uploads), {
        fetchFileOwnedImageIds: async () => ['image-0'],
      });

      const result = await sut.execute();

      expect(new Set(uploads.keys())).toEqual(new Set(['image-1']));
      expect(result).toEqual({
        uploadedImages: [
          { id: 'image-1', url: 'https://example.com/image-1.jpg' },
        ],
        count: 1,
        failedCount: 0,
      });
    });

    it('throws SyncError without uploading when the ownership lookup fails', async () => {
      const source = createMockImageSource(createImageRecords(1));
      const uploads = new Map<string, string>();
      const sut = createSut([source], createRecordingImageRepository(uploads), {
        fetchFileOwnedImageIds: async () => {
          throw new Error('Ownership lookup failed');
        },
      });

      const execution = sut.execute();

      await expect(execution).rejects.toThrow(SyncError);
      expect(uploads.size).toBe(0);
    });

    it('handles empty sources', async () => {
      const source = createMockImageSource([]);
      const imageRepository = createMockImageRepository();
      const sut = createSut([source], imageRepository);

      const result = await sut.execute();

      expect(result.count).toBe(0);
      expect(result.uploadedImages).toEqual([]);
    });

    it('continues on individual upload failures', async () => {
      const images = createImageRecords(3);
      const source = createMockImageSource(images);
      const uploadImage = vi
        .fn()
        .mockResolvedValueOnce(undefined)
        .mockRejectedValueOnce(new Error('Upload failed'))
        .mockResolvedValueOnce(undefined);
      const imageRepository = createMockImageRepository({ uploadImage });
      const sut = createSut([source], imageRepository);

      const result = await sut.execute();

      expect(result.count).toBe(2);
      expect(result.failedCount).toBe(1);
    });

    it('throws SyncError when source fails', async () => {
      const source: ExternalImageSource = {
        fetchImageSources: vi.fn().mockRejectedValue(new Error('Source error')),
      };
      const imageRepository = createMockImageRepository();
      const sut = createSut([source], imageRepository);

      await expect(sut.execute()).rejects.toThrow(SyncError);
      await expect(sut.execute()).rejects.toThrow('Source error');
    });

    it('reports all failures when all uploads fail', async () => {
      const images = createImageRecords(2);
      const source = createMockImageSource(images);
      const uploadImage = vi.fn().mockRejectedValue(new Error('Upload failed'));
      const imageRepository = createMockImageRepository({ uploadImage });
      const sut = createSut([source], imageRepository);

      const result = await sut.execute();

      expect(result.count).toBe(0);
      expect(result.failedCount).toBe(2);
      expect(result.uploadedImages).toEqual([]);
    });
  });
});
