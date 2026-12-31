import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  DraftIdSchema,
  SaveDraftRequestSchema,
  type ApiError,
  type GetDraftResponse,
  type SaveDraftResponse,
} from '@formpilot/shared';
import { sendJson } from '../sendJson.ts';
import { readJsonBody, type JsonBodyResult } from '../readJsonBody.ts';
import type { DraftService, SaveDraftServiceResult } from './draftService.ts';

type DraftErrorCode =
  | Extract<SaveDraftServiceResult, { status: 'fail' }>['code']
  | Extract<JsonBodyResult, { ok: false }>['code']
  | 'INVALID_DRAFT_ID'
  | 'INVALID_DRAFT';

const DRAFT_ERROR_MAP = {
  INVALID_DRAFT_ID: { status: 400, message: '草稿 ID 不合法' },
  INVALID_JSON: { status: 400, message: '请求体不是有效的 JSON' },
  PAYLOAD_TOO_LARGE: { status: 413, message: '请求体超过 1 MiB' },
  INVALID_DRAFT: { status: 422, message: '表单配置或版本号不合法' },
  DRAFT_ID_MISMATCH: { status: 422, message: '路径 ID 与表单 ID 不一致' },
  DRAFT_NOT_FOUND: { status: 404, message: '草稿不存在' },
  DRAFT_VERSION_CONFLICT: { status: 409, message: '草稿版本冲突' },
} satisfies Record<DraftErrorCode, { status: number; message: string }>;

function sendDraftError(res: ServerResponse, code: DraftErrorCode): void {
  const { status, message } = DRAFT_ERROR_MAP[code];
  sendJson(res, { code, message } satisfies ApiError, { status });
}

// URL.pathname 保留百分号编码，路径参数需要先解码再校验。
function parseDraftId(rawId: string): string | undefined {
  let id: string;
  try {
    id = decodeURIComponent(rawId);
  } catch {
    return undefined;
  }
  return DraftIdSchema.safeParse(id).data;
}

export async function handleGetDraft(
  service: DraftService,
  res: ServerResponse,
  rawId: string,
): Promise<void> {
  const id = parseDraftId(rawId);
  if (!id) return sendDraftError(res, 'INVALID_DRAFT_ID');

  const draft = await service.getDraft(id);
  if (!draft) return sendDraftError(res, 'DRAFT_NOT_FOUND');

  sendJson(res, { code: 'OK', data: draft } satisfies GetDraftResponse);
}

export async function handleSaveDraft(
  service: DraftService,
  req: IncomingMessage,
  res: ServerResponse,
  rawId: string,
): Promise<void> {
  const id = parseDraftId(rawId);
  if (!id) return sendDraftError(res, 'INVALID_DRAFT_ID');

  const body = await readJsonBody(req, 1024 * 1024);
  if (!body.ok) return sendDraftError(res, body.code);

  const input = SaveDraftRequestSchema.safeParse(body.data);
  if (!input.success) return sendDraftError(res, 'INVALID_DRAFT');

  const result = await service.saveDraft(id, input.data);
  if (result.status === 'fail') return sendDraftError(res, result.code);

  const status = result.type === 'CREATE' ? 201 : 200;
  sendJson(res, { code: 'OK', data: result.draft } satisfies SaveDraftResponse, { status });
}
