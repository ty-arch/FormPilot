import type { IncomingMessage, ServerResponse } from 'node:http';
import { matchDraftRoute } from './drafts/matchDraftRoute.ts';
import { handleGetDraft, handleSaveDraft } from './drafts/draftController.ts';
import { sendJson } from './sendJson.ts';

function methodNotAllowed(res: ServerResponse, allow: string) {
  sendJson(
    res,
    { code: 'METHOD_NOT_ALLOWED', message: '该接口不支持此请求方法' },
    { status: 405, headers: { Allow: allow } },
  );
}

export async function handleRequest(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const method = req.method ?? '';
  const url = new URL(req.url ?? '/', 'http://localhost');

  if (url.pathname === '/health') {
    if (method !== 'GET') return methodNotAllowed(res, 'GET');
    return sendJson(res, { ok: true });
  }

  const route = matchDraftRoute(method, url);
  switch (route.kind) {
    case 'get':
      return handleGetDraft(req, res, route.id);
    case 'save':
      return handleSaveDraft(req, res, route.id);
    case 'methodNotAllowed':
      return methodNotAllowed(res, route.allow);
    case 'notFound':
      return sendJson(res, { code: 'NOT_FOUND', message: '接口不存在' }, { status: 404 });
  }
}
