import { createRoute, OpenAPIHono, z } from '@hono/zod-openapi';
import {
  type ContentBundleIssue,
  DEFAULT_LOCALE,
  validateContentBundle,
} from 'content-schema';
import type { Context } from 'hono';
import { createImportContentBundleUseCase } from '../../infrastructure/di';
import { mapContentBundle } from '../../modules/content-import/adapters/input/content-bundle/mapper';
import {
  ImageUploadFailedError,
  ImportBusyError,
  ImportDeadlineError,
  MissingImagesError,
} from '../../modules/content-import/use-cases/shared/errors';
import {
  postLogger,
  RepositoryError,
} from '../../modules/post/adapters/shared';
import { revalidateBlogPages } from '../lib/revalidation';
import {
  ContentImportErrorResponseSchema,
  ContentImportRetryResponseSchema,
  ImportContentResponseSchema,
} from '../schemas/content';
import { ErrorResponseSchema } from '../schemas/shared';

const IMPORT_BUDGET_MS = 50_000;
// The import replaces the content of a single locale, which only format version 1 describes.
const ACCEPTED_FORMAT_VERSION = 1;
const RETRY_AFTER_SECONDS = '5';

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
    502: {
      content: {
        'application/json': { schema: ContentImportErrorResponseSchema },
      },
      description: 'One or more image uploads failed',
    },
    503: {
      headers: {
        'Retry-After': {
          description: 'Seconds to wait before retrying',
          schema: { type: 'integer' },
        },
      },
      content: {
        'application/json': { schema: ContentImportRetryResponseSchema },
      },
      description:
        'The import exhausted its time budget or another import holds the database lock',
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
    const deadline = performance.now() + IMPORT_BUDGET_MS;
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
      input.formatVersion !== ACCEPTED_FORMAT_VERSION
    ) {
      return invalidContent(c, 'UNSUPPORTED_FORMAT_VERSION');
    }
    const validation = validateContentBundle(input);
    if (!validation.success)
      return invalidContent(c, 'INVALID_BUNDLE', validation.issues);
    const mapped = mapContentBundle(validation.bundle);
    if (!mapped.success)
      return invalidContent(c, 'INVALID_BUNDLE', mapped.issues);
    const commitSha = c.req.valid('header')['x-content-commit-sha'];
    try {
      const result = await createImportContentBundleUseCase().execute(
        {
          commitSha,
          formatVersion: validation.bundle.formatVersion,
          locale: DEFAULT_LOCALE,
          ...mapped.content,
          images: mapped.images,
        },
        { deadline }
      );
      revalidateBlogPages();
      return c.json(result, 200);
    } catch (error) {
      if (error instanceof MissingImagesError) {
        return invalidContent(
          c,
          'MISSING_IMAGE',
          error.issues.map((issue) => ({
            ...issue,
            message: 'Image is missing from the bundle and Cloudinary',
          }))
        );
      }
      if (error instanceof ImageUploadFailedError) {
        const code = 'IMAGE_UPLOAD_FAILED';
        postLogger.error(
          { commitSha, code, issueCount: error.issues.length },
          'Content import image uploads failed'
        );
        return c.json(
          {
            error: {
              code,
              message: error.message,
              status: 502,
              timestamp: new Date().toISOString(),
              issues: error.issues.map((issue) => ({
                ...issue,
                message: 'Image upload failed',
              })),
            },
          },
          502
        );
      }
      if (
        error instanceof ImportDeadlineError ||
        error instanceof ImportBusyError
      ) {
        const isDeadline = error instanceof ImportDeadlineError;
        const code = isDeadline ? 'IMPORT_DEADLINE_EXCEEDED' : 'IMPORT_BUSY';
        const remainingCount = isDeadline ? error.remainingCount : undefined;
        postLogger.warn(
          { commitSha, code, remainingCount },
          'Content import requires a retry'
        );
        c.header('Retry-After', RETRY_AFTER_SECONDS);
        return c.json(
          {
            error: {
              code,
              message: error.message,
              status: 503,
              timestamp: new Date().toISOString(),
              ...(remainingCount === undefined ? {} : { remainingCount }),
            },
          },
          503
        );
      }
      if (error instanceof RepositoryError) {
        // Drizzle errors can include bind values that the API logger would emit.
        throw new Error('Content import persistence failed');
      }
      throw error;
    }
  },
  (result, c) => {
    if (!result.success) return invalidContent(c, 'INVALID_COMMIT_SHA');
  }
);

export { contentRoutes };
