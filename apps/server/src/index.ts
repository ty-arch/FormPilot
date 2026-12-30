import { createServer, type ServerResponse } from 'node:http';
import { parseEnv } from './config/env.ts';
import { handleRequest } from './handleRequest.ts';
import { sendJson } from './sendJson.ts';

export function handleRequestError(res: ServerResponse): void {
  if (res.writableEnded || res.destroyed) return;

  // 已经开始发送正文，不能再追加一份 500 JSON。
  if (res.headersSent) {
    res.destroy();
    return;
  }

  sendJson(res, { code: 'INTERNAL_ERROR', message: '服务器内部错误' }, { status: 500 });
}

export const server = createServer((req, res) => {
  handleRequest(req, res).catch((error) => {
    console.error(req.method, req.url?.split('?')[0], error);
    handleRequestError(res);
  });
});

if (import.meta.main) {
  parseEnv(process.env);
  server.listen(3000, '127.0.0.1', () => {
    console.log('FormPilot API http://127.0.0.1:3000/health');
  });
}
