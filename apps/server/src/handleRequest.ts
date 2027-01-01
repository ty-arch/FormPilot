import type { createPublicForms } from './publicForms.ts';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleGetDraft, handleSaveDraft } from './drafts/draftController.ts';
import type { DraftService } from './drafts/draftService.ts';
import { matchDraftRoute } from './drafts/matchDraftRoute.ts';
import { sendJson } from './sendJson.ts';

function methodNotAllowed(res: ServerResponse, allow: string) {
  sendJson(
    res,
    { code: 'METHOD_NOT_ALLOWED', message: '该接口不支持此请求方法' },
    { status: 405, headers: { Allow: allow } },
  );
}

export async function handleRequest(
  service: DraftService,
  req: IncomingMessage,
  res: ServerResponse,
  publicForms?: ReturnType<typeof createPublicForms>,
  checkReady?: () => Promise<void>,
): Promise<void> {
  const method = req.method ?? '';
  const url = new URL(req.url ?? '/', 'http://localhost');

  if (url.pathname === '/health' || url.pathname === '/ready') {
    if (method !== 'GET') return methodNotAllowed(res, 'GET');
    res.setHeader('Cache-Control', 'no-store');
    if (url.pathname === '/ready') {
      try {
        await checkReady?.();
      } catch {
        return sendJson(res, { ok: false }, { status: 503 });
      }
    }
    return sendJson(res, { ok: true });
  }

  const match = /^\/api\/forms\/([^/]+)(\/submissions)?$/.exec(url.pathname);
  if (match && publicForms) {
    const allow = match[2] ? 'POST' : 'GET';
    if (method !== allow) return methodNotAllowed(res, allow);
    let id: string;
    try {
      id = decodeURIComponent(match[1]);
      if (id.includes('\0')) throw new Error('无效表单 ID');
    } catch {
      return sendJson(res, { code: 'NOT_FOUND', message: '无效链接' }, { status: 404 });
    }
    if (match[2]) return publicForms.submit(id, req, res);
    return publicForms.get(id, res);
  }
  const route = matchDraftRoute(method, url);
  switch (route.kind) {
    case 'get':
      return handleGetDraft(service, res, route.id);
    case 'save':
      return handleSaveDraft(service, req, res, route.id);
    case 'methodNotAllowed':
      return methodNotAllowed(res, route.allow);
    case 'notFound':
      return sendJson(res, { code: 'NOT_FOUND', message: '接口不存在' }, { status: 404 });
  }
}
