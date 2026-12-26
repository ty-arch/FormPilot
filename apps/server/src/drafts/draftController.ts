import type { IncomingMessage, ServerResponse } from 'node:http';
import { sendJson } from '../sendJson.ts';
import { readJsonBody } from '../readJsonBody.ts';

export async function handleGetDraft(
  req: IncomingMessage,
  res: ServerResponse,
  id: string,
): Promise<void> {
  sendJson(res, {
    code: 'OK',
    data: {
      id,
    },
  });
}

export async function handleSaveDraft(
  req: IncomingMessage,
  res: ServerResponse,
  id: string,
): Promise<void> {
  const jsonBody = await readJsonBody(req, 1024 * 1024);
  if (jsonBody.ok) {
    sendJson(res, {
      code: 'OK',
      data: { id, body: jsonBody.data },
    });
    return;
  }
  switch (jsonBody.code) {
    case 'INVALID_JSON':
      sendJson(res, { code: jsonBody.code, message: '请求体不是有效的 JSON' }, { status: 400 });
      break;
    case 'PAYLOAD_TOO_LARGE':
      sendJson(res, { code: jsonBody.code, message: '请求体超过 1 MiB' }, { status: 413 });
      break;
  }
}
