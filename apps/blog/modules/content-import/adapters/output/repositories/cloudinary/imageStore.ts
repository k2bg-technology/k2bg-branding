import { ImageUploadError } from '../../../../../post/adapters/shared';
import {
  ImageLookupTimeoutError,
  type ImageStore,
} from '../../../../use-cases/import-content-bundle/imageStore';
import { getSourceDigest } from '../../../../use-cases/import-content-bundle/sourceDigest';

interface CloudinaryResource {
  public_id: string;
  context?: { custom?: { source_sha256?: unknown } } | null;
}

interface CloudinaryClient {
  api: {
    resources_by_ids(
      ids: string[],
      options: { context: true; timeout: number }
    ): Promise<{ resources: readonly CloudinaryResource[] }>;
  };
  uploader: {
    upload(
      sourceUrl: string,
      options: {
        public_id: string;
        overwrite: true;
        invalidate: true;
        context: { source_sha256: string };
        timeout: number;
      }
    ): Promise<unknown>;
  };
}

const MAX_IDS_PER_LOOKUP = 100;

class CloudinaryImageLookupError extends Error {
  constructor(cause: unknown) {
    // SDK errors can carry credentials in their request options.
    super('Failed to look up images in Cloudinary', { cause });
    this.name = this.constructor.name;
  }
}

class CloudinaryRequestTimeoutError extends Error {
  constructor() {
    super('Cloudinary request timed out');
    this.name = this.constructor.name;
  }
}

const GATEWAY_TIMEOUT_STATUS = 504;

// The SDK rejects with `{ http_code }` or `{ error: { http_code } }` depending on the response.
function isGatewayTimeout(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const { http_code: httpCode, error: nested } = error as {
    http_code?: unknown;
    error?: { http_code?: unknown } | null;
  };
  return (
    httpCode === GATEWAY_TIMEOUT_STATUS ||
    nested?.http_code === GATEWAY_TIMEOUT_STATUS
  );
}

async function withTimeout<Result>(
  timeoutMs: number,
  request: () => Promise<Result>
): Promise<Result> {
  if (timeoutMs <= 0) throw new CloudinaryRequestTimeoutError();
  const timeout = Promise.withResolvers<never>();
  const timer = setTimeout(
    () => timeout.reject(new CloudinaryRequestTimeoutError()),
    timeoutMs
  );
  try {
    return await Promise.race([request(), timeout.promise]);
  } finally {
    clearTimeout(timer);
  }
}

export class CloudinaryContentImageStore implements ImageStore {
  constructor(private readonly cloudinary: CloudinaryClient) {}

  async findImages(
    ids: readonly string[],
    { timeoutMs }: { timeoutMs: number }
  ): Promise<ReadonlyMap<string, { sourceDigest: string | null }>> {
    const images = new Map<string, { sourceDigest: string | null }>();
    const deadline = performance.now() + timeoutMs;
    const chunks = Array.from(
      { length: Math.ceil(ids.length / MAX_IDS_PER_LOOKUP) },
      (_, index) => {
        const start = index * MAX_IDS_PER_LOOKUP;
        return ids.slice(start, start + MAX_IDS_PER_LOOKUP);
      }
    );
    try {
      for (const chunk of chunks) {
        const remainingMs = deadline - performance.now();
        // The Admin SDK timeout emits an event but does not settle the promise.
        const { resources } = await withTimeout(remainingMs, () =>
          this.cloudinary.api.resources_by_ids(chunk, {
            context: true,
            timeout: remainingMs,
          })
        );
        for (const resource of resources) {
          const digest = resource.context?.custom?.source_sha256;
          images.set(resource.public_id, {
            sourceDigest: typeof digest === 'string' ? digest : null,
          });
        }
      }
      return images;
    } catch (error) {
      if (
        error instanceof CloudinaryRequestTimeoutError ||
        isGatewayTimeout(error)
      ) {
        throw new ImageLookupTimeoutError({ cause: error });
      }
      throw new CloudinaryImageLookupError(error);
    }
  }

  async uploadImage(
    id: string,
    sourceUrl: string,
    { timeoutMs }: { timeoutMs: number }
  ): Promise<void> {
    try {
      // The SDK can interpret valid HTTPS spellings as local file paths.
      const remoteUrl = sourceUrl.startsWith('https://')
        ? sourceUrl
        : new URL(sourceUrl).href;
      await withTimeout(timeoutMs, () =>
        this.cloudinary.uploader.upload(remoteUrl, {
          public_id: id,
          overwrite: true,
          invalidate: true,
          context: { source_sha256: getSourceDigest(sourceUrl) },
          timeout: timeoutMs,
        })
      );
    } catch (error) {
      throw new ImageUploadError(id, error);
    }
  }
}
