import z from 'zod';
import { FormSchema } from './form.ts';

export interface SaveDraftRequest {
  schema: FormSchema;
  /** 客户端上次读到的版本，首次创建传 0。 */
  version: number;
}

export interface ApiResponse<T> {
  code: 'OK';
  data: T;
}

export type SaveDraftResponse = ApiResponse<Draft>;
export type GetDraftResponse = ApiResponse<Draft>;

export const SaveDraftRequestSchema = z.object({
  schema: FormSchema,
  version: z.int().nonnegative(),
});

export const DraftIdSchema = FormSchema.shape.id;

export const DraftSchema = z.object({
  schema: FormSchema,
  version: z.int().positive(),
  updatedAt: z.iso.datetime(),
});

export type Draft = z.infer<typeof DraftSchema>;

export function createApiResponseSchema<T extends z.ZodType>(dataSchema: T) {
  return z.object({
    code: z.literal('OK'),
    data: dataSchema,
  });
}

export const DraftResponseSchema = createApiResponseSchema(DraftSchema);

export const ApiErrorSchema = z.object({
  code: z.enum([
    'NOT_FOUND',
    'METHOD_NOT_ALLOWED',
    'PAYLOAD_TOO_LARGE',
    'DRAFT_NOT_FOUND',
    'INVALID_JSON',
    'INVALID_DRAFT_ID',
    'INVALID_DRAFT',
    'DRAFT_ID_MISMATCH',
    'DRAFT_VERSION_CONFLICT',
    'INTERNAL_ERROR',
    'INVALID_PUBLISH',
    'NOT_PUBLISHED',
    'INVALID_SUBMISSION',
    'SUBMISSION_CONFLICT',
  ]),
  message: z.string(),
});

export type ApiError = z.infer<typeof ApiErrorSchema>;
