import { Hono } from 'hono';
import { revalidatePath, revalidateTag } from 'next/cache';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createImportContentBundleUseCase } from '../../infrastructure/di';
import { ImportContentBundle } from '../../modules/content-import/use-cases/import-content-bundle/useCase';
import { ImportBusyError } from '../../modules/content-import/use-cases/shared/errors';
import {
  postLogger,
  RepositoryError,
} from '../../modules/post/adapters/shared';
import { errorHandler } from '../middleware/errorHandler';
import { contentRoutes } from './content';

vi.mock('../../infrastructure/di', () => ({
  createImportContentBundleUseCase: vi.fn(),
}));
vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}));

const commitSha = 'a'.repeat(40);
const post = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  title: 'File post',
  type: 'ARTICLE',
  status: 'PUBLISHED',
  slug: 'file-post',
  excerpt: '',
  category: 'ENGINEERING',
  tags: [],
  releaseDate: '2024-01-01',
  revisionDate: '2024-01-01',
  content: 'Content',
  createdAt: '2024-01-01T00:00:00Z',
  updatedAt: '2024-01-01T00:00:00Z',
};
const bundle = {
  formatVersion: 1,
  locale: 'ja',
  posts: [post],
  pages: [],
  authors: {},
  media: [],
  affiliates: [],
};
const logger = { warn: vi.fn(), error: vi.fn() };
const existingImageStore = {
  findImages: async () => new Map([[post.id, { sourceDigest: null }]]),
  uploadImage: async () => {
    throw new Error('Unexpected upload');
  },
};

describe('PUT /content', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers({ toFake: ['Date', 'performance'] });
    vi.setSystemTime(new Date('2025-01-01T00:00:00Z'));
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it.each([
    {
      name: 'missing header',
      header: undefined,
      body: JSON.stringify(bundle),
      code: 'INVALID_COMMIT_SHA',
    },
    {
      name: 'invalid header',
      header: 'bad',
      body: JSON.stringify(bundle),
      code: 'INVALID_COMMIT_SHA',
    },
    {
      name: 'malformed JSON',
      header: commitSha,
      body: '{',
      code: 'INVALID_JSON',
    },
    {
      name: 'unsupported version',
      header: commitSha,
      body: JSON.stringify({ ...bundle, formatVersion: 3 }),
      code: 'UNSUPPORTED_FORMAT_VERSION',
    },
  ])('rejects $name before importing', async ({ header, body, code }) => {
    const sut = new Hono().route('/', contentRoutes);

    const response = await sut.request('/content', {
      method: 'PUT',
      headers: header ? { 'x-content-commit-sha': header } : {},
      body,
    });

    expect(response.status).toBe(422);
    const result = await response.json();
    expect(result.error).toMatchObject({ code, status: 422 });
    expect(createImportContentBundleUseCase).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it.each([
    {
      name: 'a schema-invalid post',
      invalidPost: { ...post, slug: 'INVALID' },
    },
    {
      name: 'a published post dated in the future',
      invalidPost: {
        ...post,
        releaseDate: '2026-01-01',
        revisionDate: '2026-01-01',
      },
    },
  ])(
    'rejects a bundle with $name and reports the item before importing',
    async ({ invalidPost }) => {
      const sut = new Hono().route('/', contentRoutes);

      const response = await sut.request('/content', {
        method: 'PUT',
        headers: { 'x-content-commit-sha': commitSha },
        body: JSON.stringify({ ...bundle, posts: [invalidPost] }),
      });

      expect(response.status).toBe(422);
      const result = await response.json();
      expect(result.error).toMatchObject({
        code: 'INVALID_BUNDLE',
        status: 422,
        issues: expect.arrayContaining([
          expect.objectContaining({
            item: `posts/${post.id}`,
            message: expect.any(String),
          }),
        ]),
      });
      expect(createImportContentBundleUseCase).not.toHaveBeenCalled();
      expect(revalidatePath).not.toHaveBeenCalled();
    }
  );

  it('rejects a media domain violation before running the import or revalidation', async () => {
    const sut = new Hono().route('/', contentRoutes);
    const media = {
      id: '550e8400-e29b-41d4-a716-446655440101',
      type: 'IMAGE',
      name: ' ',
      sourceUrl: 'https://example.com/image.png',
      width: 640,
      height: 480,
    };
    const useCase = new ImportContentBundle(
      {
        replaceAll: async () => {
          throw new Error('Unexpected import');
        },
      },
      existingImageStore,
      logger,
      () => performance.now()
    );
    const execute = vi.spyOn(useCase, 'execute');
    vi.mocked(createImportContentBundleUseCase).mockReturnValue(useCase);

    const response = await sut.request('/content', {
      method: 'PUT',
      headers: { 'x-content-commit-sha': commitSha },
      body: JSON.stringify({ ...bundle, media: [media] }),
    });

    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({
      error: {
        code: 'INVALID_BUNDLE',
        issues: [
          {
            item: 'media/550e8400-e29b-41d4-a716-446655440101',
            field: '',
            message: 'MediaName cannot be empty',
          },
        ],
      },
    });
    expect(execute).not.toHaveBeenCalled();
    expect(createImportContentBundleUseCase).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it.each([
    {
      scenario: 'missing hero image',
      sourceUrl: undefined,
      bodyReadMs: 0,
      status: 422,
      code: 'MISSING_IMAGE',
      details: {
        issues: [
          {
            item: `posts/${post.id}`,
            field: 'heroImage',
            message: 'Image is missing from the bundle and Cloudinary',
          },
        ],
      },
      retryAfter: null,
      logLevel: 'warn',
      logDetails: { issueCount: 1 },
    },
    {
      scenario: 'failed upload',
      sourceUrl: 'https://example.com/hero.jpg',
      bodyReadMs: 0,
      status: 502,
      code: 'IMAGE_UPLOAD_FAILED',
      details: {
        issues: [
          {
            item: `posts/${post.id}`,
            field: 'heroImage',
            message: 'Image upload failed',
          },
        ],
      },
      retryAfter: null,
      logLevel: 'error',
      logDetails: { issueCount: 1 },
    },
    {
      scenario: 'a body read that leaves too little time to start an upload',
      sourceUrl: 'https://example.com/hero.jpg',
      bodyReadMs: 21_000,
      status: 503,
      code: 'IMPORT_DEADLINE_EXCEEDED',
      details: { remainingCount: 1 },
      retryAfter: '5',
      logLevel: 'warn',
      logDetails: { remainingCount: 1 },
    },
  ] as const)(
    'maps $scenario to $status without revalidating',
    async ({
      sourceUrl,
      bodyReadMs,
      status,
      code,
      details,
      retryAfter,
      logLevel,
      logDetails,
    }) => {
      const log = vi.spyOn(postLogger, logLevel);
      const useCase = new ImportContentBundle(
        {
          replaceAll: async () => {
            throw new Error('Unexpected import');
          },
        },
        {
          findImages: async () => new Map(),
          uploadImage: async () => {
            throw new Error('Cloudinary rejected upload');
          },
        },
        logger,
        () => performance.now()
      );
      vi.mocked(createImportContentBundleUseCase).mockReturnValue(useCase);
      const sut = new Hono().route('/', contentRoutes);

      const request = new Request('http://localhost/content', {
        method: 'PUT',
        headers: { 'x-content-commit-sha': commitSha },
        body: JSON.stringify({
          ...bundle,
          posts: [{ ...post, heroImage: sourceUrl }],
        }),
      });
      const readBody = request.text.bind(request);
      vi.spyOn(request, 'text').mockImplementation(() => {
        vi.advanceTimersByTime(bodyReadMs);
        return readBody();
      });

      const response = await sut.request(request);

      expect(response.status).toBe(status);
      expect(await response.json()).toMatchObject({
        error: { code, status, ...details },
      });
      expect(response.headers.get('Retry-After')).toBe(retryAfter);
      expect(log).toHaveBeenCalledWith(
        expect.objectContaining({ commitSha, code, ...logDetails }),
        expect.any(String)
      );
      expect(revalidatePath).not.toHaveBeenCalled();
      expect(revalidateTag).not.toHaveBeenCalled();
    }
  );

  it('returns a retryable 503 when a concurrent import holds the lock', async () => {
    const warn = vi.spyOn(postLogger, 'warn');
    const useCase = new ImportContentBundle(
      {
        replaceAll: async () => {
          throw new ImportBusyError();
        },
      },
      existingImageStore,
      logger,
      () => performance.now()
    );
    vi.mocked(createImportContentBundleUseCase).mockReturnValue(useCase);
    const sut = new Hono().route('/', contentRoutes);

    const response = await sut.request('/content', {
      method: 'PUT',
      headers: { 'x-content-commit-sha': commitSha },
      body: JSON.stringify(bundle),
    });

    expect(response.status).toBe(503);
    const body = await response.json();
    expect(body.error).toMatchObject({ code: 'IMPORT_BUSY', status: 503 });
    expect(body.error).not.toHaveProperty('remainingCount');
    expect(response.headers.get('Retry-After')).toBe('5');
    expect(warn).toHaveBeenCalledWith(
      expect.objectContaining({ commitSha, code: 'IMPORT_BUSY' }),
      expect.any(String)
    );
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it('returns the generic 500 when image lookup fails without a timeout', async () => {
    const useCase = new ImportContentBundle(
      {
        replaceAll: async () => {
          throw new Error('Unexpected import');
        },
      },
      {
        ...existingImageStore,
        findImages: async () => {
          throw new Error('Cloudinary lookup rejected');
        },
      },
      logger,
      () => performance.now()
    );
    vi.mocked(createImportContentBundleUseCase).mockReturnValue(useCase);
    const sut = new Hono().route('/', contentRoutes).onError(errorHandler);

    const response = await sut.request('/content', {
      method: 'PUT',
      headers: { 'x-content-commit-sha': commitSha },
      body: JSON.stringify(bundle),
    });

    expect(response.status).toBe(500);
    expect(await response.json()).toMatchObject({
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Internal Server Error',
        status: 500,
      },
    });
    expect(response.headers.get('Retry-After')).toBeNull();
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it('keeps database bind values out of the error sent to the API logger', async () => {
    const useCase = new ImportContentBundle(
      {
        replaceAll: async () => {
          throw new RepositoryError(
            'Failed to import content bundle',
            new Error('PostgreSQL statement canceled with params: private-url')
          );
        },
      },
      existingImageStore,
      logger,
      () => performance.now()
    );
    vi.mocked(createImportContentBundleUseCase).mockReturnValue(useCase);
    const handleError = vi.fn(errorHandler);
    const sut = new Hono().route('/', contentRoutes).onError(handleError);

    const response = await sut.request('/content', {
      method: 'PUT',
      headers: { 'x-content-commit-sha': commitSha },
      body: JSON.stringify(bundle),
    });

    expect(response.status).toBe(500);
    expect(handleError.mock.calls[0][0]).toMatchObject({
      message: 'Content import persistence failed',
    });
    expect(handleError.mock.calls[0][0]).not.toHaveProperty('cause');
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it.each([
    {
      formatVersion: 1,
      body: bundle,
      locales: ['ja'],
      expectedPosts: [{ id: post.id, locale: 'ja' }],
    },
    {
      formatVersion: 2,
      body: {
        formatVersion: 2,
        posts: [
          { ...post, locale: 'ja' },
          { ...post, locale: 'en', title: 'English file post' },
        ],
        pages: [],
        authors: {},
        media: [],
        affiliates: [],
      },
      locales: ['ja', 'en'],
      expectedPosts: [
        { id: post.id, locale: 'ja' },
        { id: post.id, locale: 'en' },
      ],
    },
  ])(
    'imports a format version $formatVersion bundle within its replace scope and revalidates public pages',
    async ({ formatVersion, body, locales, expectedPosts }) => {
      const result = {
        upsertedCount: 1,
        unpublishedCount: 2,
        takenOverPostIds: [post.id],
        mediaUpsertedCount: 3,
        mediaArchivedCount: 4,
        affiliateUpsertedCount: 5,
        affiliateArchivedCount: 6,
      };
      const useCase = new ImportContentBundle(
        { replaceAll: async () => result },
        existingImageStore,
        logger,
        () => performance.now()
      );
      const execute = vi.spyOn(useCase, 'execute');
      vi.mocked(createImportContentBundleUseCase).mockReturnValue(useCase);
      const sut = new Hono().route('/', contentRoutes);

      const response = await sut.request('/content', {
        method: 'PUT',
        headers: { 'x-content-commit-sha': commitSha },
        body: JSON.stringify(body),
      });

      expect(response.status).toBe(200);
      expect(await response.json()).toEqual(result);
      expect(execute).toHaveBeenCalledWith(
        expect.objectContaining({
          commitSha,
          formatVersion,
          locales,
          authors: [],
        }),
        { deadline: expect.any(Number) }
      );
      expect(
        execute.mock.calls[0][0].posts.map((importedPost) => ({
          id: importedPost.id.getValue(),
          locale: importedPost.locale,
        }))
      ).toEqual(expectedPosts);
      expect(revalidatePath).toHaveBeenCalledWith(
        '/[locale]/blog/[id]/[slug]',
        'page'
      );
    }
  );
});
