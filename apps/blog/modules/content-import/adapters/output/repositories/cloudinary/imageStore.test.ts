import { afterEach, describe, expect, it, vi } from 'vitest';
import { ImageLookupTimeoutError } from '../../../../use-cases/import-content-bundle/imageStore';
import { CloudinaryContentImageStore } from './imageStore';

type Cloudinary = ConstructorParameters<typeof CloudinaryContentImageStore>[0];

function setup() {
  const lookup = vi.fn<Cloudinary['api']['resources_by_ids']>();
  const upload = vi.fn<Cloudinary['uploader']['upload']>();
  const sut = new CloudinaryContentImageStore({
    api: { resources_by_ids: lookup },
    uploader: { upload },
  });
  return { sut, lookup, upload };
}

describe('CloudinaryContentImageStore', () => {
  afterEach(() => vi.useRealTimers());

  it('looks up context in chunks of at most 100 IDs and keeps images without a digest', async () => {
    const { sut, lookup } = setup();
    const ids = Array.from({ length: 101 }, (_, index) => `image-${index}`);
    lookup.mockImplementation(async (publicIds, options) => {
      if (publicIds.length > 100 || !options.context) {
        throw new Error('Invalid lookup options');
      }
      return {
        resources: publicIds.map((public_id) =>
          public_id === 'image-100'
            ? {
                public_id,
                context: { custom: { source_sha256: 'known-digest' } },
              }
            : { public_id }
        ),
      };
    });

    const images = await sut.findImages(ids, { timeoutMs: 10_000 });

    expect(images.size).toBe(101);
    expect(images.get('image-0')).toEqual({ sourceDigest: null });
    expect(images.get('image-100')).toEqual({ sourceDigest: 'known-digest' });
  });

  it('preserves an Admin SDK failure as a non-enumerable cause', async () => {
    const { sut, lookup } = setup();
    const sdkFailure = {
      request_options: { auth: 'test-key:test-secret' },
      error: { message: 'Unauthorized' },
    };
    lookup.mockRejectedValue(sdkFailure);

    const attempt = sut.findImages(['image'], { timeoutMs: 10_000 });

    await expect(attempt).rejects.toHaveProperty(
      'name',
      'CloudinaryImageLookupError'
    );
    await expect(attempt).rejects.toSatisfy((error: Error) => {
      const cause = Object.getOwnPropertyDescriptor(error, 'cause');
      return cause?.enumerable === false && cause.value === sdkFailure;
    });
  });

  it.each([
    { shape: 'unexpected status', sdkFailure: { http_code: 504 } },
    { shape: 'error response', sdkFailure: { error: { http_code: 504 } } },
  ])(
    'reports a Cloudinary gateway timeout ($shape) as a lookup timeout',
    async ({ sdkFailure }) => {
      const { sut, lookup } = setup();
      lookup.mockRejectedValue(sdkFailure);

      const attempt = sut.findImages(['image'], { timeoutMs: 10_000 });

      await expect(attempt).rejects.toThrow(ImageLookupTimeoutError);
    }
  );

  it('rejects a stalled lookup within the shared timeout for all chunks', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
    const { sut, lookup } = setup();
    const ids = Array.from({ length: 101 }, (_, index) => `image-${index}`);
    lookup
      .mockImplementationOnce(
        () =>
          new Promise((resolve) =>
            setTimeout(resolve, 6_000, { resources: [] })
          )
      )
      .mockReturnValueOnce(Promise.withResolvers<never>().promise);

    const attempt = sut.findImages(ids, { timeoutMs: 10_000 });
    const timeout = expect(attempt).rejects.toThrow(ImageLookupTimeoutError);
    await vi.advanceTimersByTimeAsync(10_000);

    await timeout;
    await expect(attempt).rejects.toMatchObject({
      cause: { name: 'CloudinaryRequestTimeoutError' },
    });
    expect(lookup).toHaveBeenNthCalledWith(2, ['image-100'], {
      context: true,
      timeout: 4_000,
    });
  });

  it.each([
    {
      scheme: 'lowercase',
      sourceUrl: 'https://example.com/image.png?version=2',
      digest:
        '5b7b6f54df000bdad7e606f3853a19f61c577ae6becadcab26a0db8b80706f79',
    },
    {
      scheme: 'uppercase',
      sourceUrl: 'HTTPS://example.com/image.png?version=2',
      digest:
        'b4c3c0cef40a8d36f6bcda35f2366393d2cde5c620611900bf949658d269dc2c',
    },
    {
      scheme: 'control-prefixed uppercase',
      sourceUrl: '\u0001HTTPS://example.com/image.png?version=2',
      digest:
        'c323346a2bc525739a15eb660b863f2efca9bb00d501384a35dc0d75060187de',
    },
  ])(
    'overwrites the image and records a digest of the complete $scheme source URL',
    async ({ sourceUrl, digest }) => {
      const { sut, upload } = setup();
      upload.mockResolvedValue({});

      await sut.uploadImage('image', sourceUrl, { timeoutMs: 15_000 });

      expect(upload).toHaveBeenCalledExactlyOnceWith(
        'https://example.com/image.png?version=2',
        {
          public_id: 'image',
          overwrite: true,
          invalidate: true,
          context: { source_sha256: digest },
          timeout: 15_000,
        }
      );
    }
  );

  it('preserves the provider cause when an upload fails', async () => {
    const { sut, upload } = setup();
    const sdkFailure = new Error('Upload rejected');
    upload.mockRejectedValue(sdkFailure);

    const attempt = sut.uploadImage('image', 'https://example.com/image.png', {
      timeoutMs: 15_000,
    });

    await expect(attempt).rejects.toMatchObject({
      name: 'ImageUploadError',
      cause: sdkFailure,
    });
  });

  it('rejects a stalled upload when its timeout elapses', async () => {
    vi.useFakeTimers();
    const { sut, upload } = setup();
    upload.mockReturnValue(Promise.withResolvers<never>().promise);

    const attempt = sut.uploadImage('image', 'https://example.com/image.png', {
      timeoutMs: 15_000,
    });
    const failure = expect(attempt).rejects.toMatchObject({
      name: 'ImageUploadError',
      cause: { name: 'CloudinaryRequestTimeoutError' },
    });
    await vi.advanceTimersByTimeAsync(15_000);

    await failure;
  });
});
