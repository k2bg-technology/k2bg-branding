import { type Logger, SyncError } from '../../shared';
import type {
  ExternalImageSource,
  ImageSourceRecord,
} from './externalImageSource';
import type { FileOwnedImageIdSource } from './fileOwnedImageIdSource';
import type { ImageRepository } from './imageRepository';

export interface SyncHeroImagesOutput {
  uploadedImages: ImageSourceRecord[];
  count: number;
  failedCount: number;
}

export class SyncHeroImages {
  constructor(
    private readonly imageSources: ExternalImageSource[],
    private readonly imageRepository: ImageRepository,
    private readonly fileOwnedImageIds: FileOwnedImageIdSource,
    private readonly logger: Logger
  ) {}

  async execute(): Promise<SyncHeroImagesOutput> {
    try {
      const allImages = await this.collectImagesFromAllSources();
      const ownedIds = new Set(
        await this.fileOwnedImageIds.fetchFileOwnedImageIds()
      );
      const skippedIds = new Set<string>();
      const imagesToUpload = allImages.filter(({ id }) => {
        if (ownedIds.has(id)) {
          skippedIds.add(id);
          return false;
        }
        return true;
      });
      if (skippedIds.size > 0) {
        this.logger.warn(
          { imageIds: Array.from(skippedIds) },
          'Skipped file-owned hero images'
        );
      }

      const results = await this.uploadImages(imagesToUpload);

      const uploaded = results.filter((r) => r.success);
      const failed = results.filter((r) => !r.success);

      return {
        uploadedImages: uploaded.map((r) => r.image),
        count: uploaded.length,
        failedCount: failed.length,
      };
    } catch (error) {
      if (error instanceof SyncError) {
        throw error;
      }
      throw new SyncError(
        `Failed to sync hero images: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`
      );
    }
  }

  private async collectImagesFromAllSources(): Promise<ImageSourceRecord[]> {
    const results = await Promise.all(
      this.imageSources.map((source) => source.fetchImageSources())
    );
    return results.flat();
  }

  private async uploadImages(
    images: ImageSourceRecord[]
  ): Promise<Array<{ image: ImageSourceRecord; success: boolean }>> {
    return Promise.all(
      images.map(async (image) => {
        try {
          await this.imageRepository.uploadImage(image.id, image.url);
          return { image, success: true };
        } catch (error) {
          this.logger.error(
            { err: error, imageId: image.id },
            'Failed to upload hero image'
          );
          return { image, success: false };
        }
      })
    );
  }
}
