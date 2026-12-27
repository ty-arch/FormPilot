import z from 'zod';
import { FormSchema } from './form.ts';

export interface SaveDraftRequest {
  schema: FormSchema;
  /** 客户端上次读到的版本，首次创建传 0。 */
  version: number;
}

export interface Draft {
  schema: FormSchema;
  /** 服务端保存成功后的版本，从 1 开始。 */
  version: number;
  /** 服务端生成的 UTC 时间，采用 ISO 8601 格式。 */
  updatedAt: string;
}

export interface ApiResponse<T> {
  code: 'OK';
  data: T;
}

export type SaveDraftResponse = ApiResponse<Draft>;
export type GetDraftResponse = ApiResponse<Draft>;

export interface ApiError {
  code:
    | 'NOT_FOUND'
    | 'METHOD_NOT_ALLOWED'
    | 'PAYLOAD_TOO_LARGE'
    | 'DRAFT_NOT_FOUND'
    | 'INVALID_JSON'
    | 'INVALID_DRAFT_ID'
    | 'INVALID_DRAFT'
    | 'DRAFT_ID_MISMATCH'
    | 'DRAFT_VERSION_CONFLICT'
    | 'INTERNAL_ERROR';
  message: string;
}

export const SaveDraftRequestSchema = z.object({
  schema: FormSchema,
  version: z.int().nonnegative(),
});

export const DraftIdSchema = FormSchema.shape.id;
