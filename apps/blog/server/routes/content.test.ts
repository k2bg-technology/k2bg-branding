import { Hono } from 'hono';
import { revalidatePath } from 'next/cache';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createImportContentBundleUseCase } from '../../infrastructure/di';
import { ImportContentBundle } from '../../modules/content-import/use-cases/import-content-bundle/useCase';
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

describe('PUT /content', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2025-01-01T00:00:00Z'));
  });
  afterEach(() => vi.useRealTimers());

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
      body: JSON.stringify({ ...bundle, formatVersion: 2 }),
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
      { warn: vi.fn(), error: vi.fn() }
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

  it('imports mapped content and revalidates public pages', async () => {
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
      { warn: vi.fn(), error: vi.fn() }
    );
    const execute = vi.spyOn(useCase, 'execute');
    vi.mocked(createImportContentBundleUseCase).mockReturnValue(useCase);
    const sut = new Hono().route('/', contentRoutes);

    const response = await sut.request('/content', {
      method: 'PUT',
      headers: { 'x-content-commit-sha': commitSha },
      body: JSON.stringify(bundle),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(result);
    expect(execute).toHaveBeenCalledWith(
      expect.objectContaining({
        commitSha,
        formatVersion: 1,
        locale: 'ja',
        authors: [],
      })
    );
    expect(execute.mock.calls[0][0].posts[0].id.getValue()).toBe(post.id);
    expect(revalidatePath).toHaveBeenCalledWith('/blog/[id]/[slug]', 'page');
  });
});
