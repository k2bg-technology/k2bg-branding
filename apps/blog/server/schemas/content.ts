import { z } from '@hono/zod-openapi';
import { ErrorResponseSchema } from './shared';

const ContentBundleIssueSchema = z.object({
  item: z.string(),
  field: z.string(),
  message: z.string(),
});
export const ContentImportErrorResponseSchema = z
  .object({
    error: ErrorResponseSchema.shape.error.extend({
      issues: z.array(ContentBundleIssueSchema).optional(),
    }),
  })
  .openapi('ContentImportErrorResponse');
export const ImportContentResponseSchema = z
  .object({
    upsertedCount: z.number(),
    unpublishedCount: z.number(),
    takenOverPostIds: z.array(z.string()),
    mediaUpsertedCount: z.number(),
    mediaArchivedCount: z.number(),
    affiliateUpsertedCount: z.number(),
    affiliateArchivedCount: z.number(),
  })
  .openapi('ImportContentResponse');
