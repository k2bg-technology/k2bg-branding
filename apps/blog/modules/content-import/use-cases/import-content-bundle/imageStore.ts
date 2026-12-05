export interface ContentImage {
  id: string;
  sourceUrl: string | null;
  item: string;
  field: string;
}

export interface ImageStore {
  findImages(
    ids: readonly string[],
    options: { timeoutMs: number }
  ): Promise<ReadonlyMap<string, { sourceDigest: string | null }>>;
  uploadImage(
    id: string,
    sourceUrl: string,
    options: { timeoutMs: number }
  ): Promise<void>;
}

export class ImageLookupTimeoutError extends Error {
  constructor(options?: ErrorOptions) {
    super('Image lookup timed out', options);
    this.name = this.constructor.name;
  }
}
