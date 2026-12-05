import type { Logger } from '../../../post/use-cases/shared/logger';
import {
  ImageUploadFailedError,
  ImportDeadlineError,
  MissingImagesError,
} from '../shared/errors';
import type {
  ContentImportInput,
  ContentImportRepository,
  ContentImportResult,
} from './contentImportRepository';
import {
  type ContentImage,
  ImageLookupTimeoutError,
  type ImageStore,
} from './imageStore';
import { getSourceDigest } from './sourceDigest';

const LOOKUP_TIMEOUT_MS = 10_000;
const UPLOAD_TIMEOUT_MS = 15_000;
const DATABASE_RESERVE_MS = 15_000;
const UPLOAD_CONCURRENCY = 4;

export class ImportContentBundle {
  constructor(
    private readonly repository: ContentImportRepository,
    private readonly imageStore: ImageStore,
    private readonly logger: Logger,
    private readonly now: () => number
  ) {}

  async execute(
    { images, ...input }: ContentImportInput & { images: ContentImage[] },
    { deadline }: { deadline: number }
  ): Promise<ContentImportResult> {
    if (images.length > 0) await this.ensureImages(images, deadline);
    if (deadline - this.now() < DATABASE_RESERVE_MS) {
      throw new ImportDeadlineError();
    }

    const result = await this.repository.replaceAll(input);
    if (result.takenOverPostIds.length > 0) {
      this.logger.warn(
        { postIds: result.takenOverPostIds },
        'Markdown posts took over Notion posts'
      );
    }
    return result;
  }

  private async ensureImages(images: ContentImage[], deadline: number) {
    const timeoutMs = Math.min(
      LOOKUP_TIMEOUT_MS,
      deadline - this.now() - DATABASE_RESERVE_MS
    );
    if (timeoutMs <= 0) throw new ImportDeadlineError();

    const storedImages = await this.imageStore
      .findImages(
        images.map(({ id }) => id),
        { timeoutMs }
      )
      .catch((error: unknown) => {
        if (error instanceof ImageLookupTimeoutError) {
          throw new ImportDeadlineError(undefined, { cause: error });
        }
        throw error;
      });

    const missingImages: Array<{ item: string; field: string }> = [];
    const uploads: Array<ContentImage & { sourceUrl: string }> = [];
    for (const { id, sourceUrl, item, field } of images) {
      const storedImage = storedImages.get(id);
      if (sourceUrl === null) {
        if (!storedImage) missingImages.push({ item, field });
      } else if (storedImage?.sourceDigest !== getSourceDigest(sourceUrl)) {
        uploads.push({ id, sourceUrl, item, field });
      }
    }
    if (missingImages.length > 0) throw new MissingImagesError(missingImages);

    const pendingUploads = uploads.values();
    const failedUploads: Array<{ item: string; field: string }> = [];
    const uploadImages = async () => {
      while (deadline - this.now() >= UPLOAD_TIMEOUT_MS + DATABASE_RESERVE_MS) {
        const next = pendingUploads.next();
        if (next.done) return;
        const { id, sourceUrl, item, field } = next.value;
        try {
          await this.imageStore.uploadImage(id, sourceUrl, {
            timeoutMs: UPLOAD_TIMEOUT_MS,
          });
        } catch (error) {
          // Provider errors can contain the source URL.
          this.logger.error(
            {
              imageId: id,
              errorName: error instanceof Error ? error.name : undefined,
            },
            'Content import image upload failed'
          );
          failedUploads.push({ item, field });
        }
      }
    };

    await Promise.all(
      Array.from(
        { length: Math.min(UPLOAD_CONCURRENCY, uploads.length) },
        uploadImages
      )
    );
    if (failedUploads.length > 0) {
      throw new ImageUploadFailedError(failedUploads);
    }
    const remainingCount = Array.from(pendingUploads).length;
    if (remainingCount > 0) throw new ImportDeadlineError(remainingCount);
  }
}
