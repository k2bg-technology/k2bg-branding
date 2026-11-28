import { createRoute, OpenAPIHono, z } from '@hono/zod-openapi';
import {
  CONTENT_BUNDLE_FORMAT_VERSION,
  type ContentBundleIssue,
  validateContentBundle,
} from 'content-schema';
import type { Context } from 'hono';
import { createImportPostsFromBundleUseCase } from '../../infrastructure/di';
import { contentBundleToPosts } from '../../modules/post/adapters/input/content-bundle';
import { postLogger } from '../../modules/post/adapters/shared';
import { revalidateBlogPages } from '../lib/revalidation';
import {
  ContentImportErrorResponseSchema,
  ImportContentResponseSchema,
} from '../schemas/content';
import { ErrorResponseSchema } from '../schemas/shared';

const importContentRoute = createRoute({
  method: 'put',
  path: '/content',
  summary: 'Import published content from a bundle',
  security: [{ ApiKeyAuth: [] }],
  request: {
    headers: z.object({
      'x-content-commit-sha': z.string().regex(/^[0-9a-f]{40}$/),
    }),
  },
  requestBody: {
    required: true,
    content: {
      'application/json': {
        schema: {
          type: 'object',
          description: 'Content bundle (content-schema)',
        },
      },
    },
  },
  responses: {
    200: {
      content: { 'application/json': { schema: ImportContentResponseSchema } },
      description: 'Imported content',
    },
    401: {
      content: { 'application/json': { schema: ErrorResponseSchema } },
      description: 'Unauthorized',
    },
    422: {
      content: {
        'application/json': { schema: ContentImportErrorResponseSchema },
      },
      description: 'Invalid content',
    },
    500: {
      content: { 'application/json': { schema: ErrorResponseSchema } },
      description: 'Import failed',
    },
  },
});

function invalidContent(
  c: Context,
  code: string,
  issues?: ContentBundleIssue[]
) {
  postLogger.warn(
    {
      commitSha: c.req.header('x-content-commit-sha'),
      code,
      issueCount: issues?.length ?? 0,
    },
    'Rejected content import'
  );
  return c.json(
    {
      error: {
        code,
        message: 'Content import validation failed',
        status: 422,
        timestamp: new Date().toISOString(),
        ...(issues ? { issues } : {}),
      },
    },
    422
  );
}

const contentRoutes = new OpenAPIHono();
contentRoutes.openapi(
  importContentRoute,
  async (c) => {
    const raw = await c.req.text();
    const parsed = (() => {
      try {
        return { success: true as const, value: JSON.parse(raw) as unknown };
      } catch {
        return { success: false as const };
      }
    })();
    if (!parsed.success) return invalidContent(c, 'INVALID_JSON');
    const input = parsed.value;
    if (
      typeof input !== 'object' ||
      input === null ||
      !('formatVersion' in input) ||
      input.formatVersion !== CONTENT_BUNDLE_FORMAT_VERSION
    ) {
      return invalidContent(c, 'UNSUPPORTED_FORMAT_VERSION');
    }
    const validation = validateContentBundle(input);
    if (!validation.success)
      return invalidContent(c, 'INVALID_BUNDLE', validation.issues);
    const mapped = contentBundleToPosts(validation.bundle);
    if (!mapped.success)
      return invalidContent(c, 'INVALID_BUNDLE', mapped.issues);
    const result = await createImportPostsFromBundleUseCase().execute({
      commitSha: c.req.valid('header')['x-content-commit-sha'],
      formatVersion: validation.bundle.formatVersion,
      locale: validation.bundle.locale,
      posts: mapped.posts,
      authors: mapped.authors,
    });
    revalidateBlogPages();
    return c.json(result, 200);
  },
  (result, c) => {
    if (!result.success) return invalidContent(c, 'INVALID_COMMIT_SHA');
  }
);

export { contentRoutes };
