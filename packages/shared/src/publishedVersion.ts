import { z } from 'zod';
import { FormSchema } from './form.ts';
import { createApiResponseSchema } from './draft.ts';

// id 标识一次发布，schema.id 标识这份表单。
export const PublishedVersionSchema = z.object({
  id: z.uuid(),
  schema: FormSchema,
  version: z.int().positive(),
  draftVersion: z.int().positive(),
  publishedAt: z.iso.datetime(),
});

export type PublishedVersion = z.infer<typeof PublishedVersionSchema>;

export const PublishRequestSchema = z.object({ expectedDraftVersion: z.int().positive() });
export const PublishedResponseSchema = createApiResponseSchema(PublishedVersionSchema);
