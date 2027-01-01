import { createPublicForms } from './publicForms.ts';
import { once } from 'node:events';
import { createServer, type ServerResponse } from 'node:http';
import { parseEnv } from './config/env.ts';
import { createPool } from './db/pool.ts';
import type { DraftRepository } from './drafts/draftRepository.ts';
import { createDraftService } from './drafts/draftService.ts';
import { PostgresDraftRepository } from './drafts/postgresDraftRepository.ts';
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

export function createAppServer(
  repository: DraftRepository,
  publicForms?: ReturnType<typeof createPublicForms>,
  checkReady?: () => Promise<void>,
) {
  const service = createDraftService(repository);
  return createServer((req, res) => {
    handleRequest(service, req, res, publicForms, checkReady).catch((error) => {
      console.error(req.method, req.url?.split('?')[0], error);
      handleRequestError(res);
    });
  });
}

if (import.meta.main) {
  const pool = createPool(parseEnv(process.env));
  try {
    // 在对外提供服务前确认数据库可用且已迁移。
    await pool.query('SELECT id, title, config, version, updated_at FROM drafts LIMIT 0');
    await pool.query('SELECT id FROM published_versions LIMIT 0');
    await pool.query('SELECT id FROM submissions LIMIT 0');
    const server = createAppServer(
      new PostgresDraftRepository(pool),
      createPublicForms(pool),
      async () => {
        const probe = { text: 'SELECT 1', query_timeout: 1500 };
        await pool.query(probe);
      },
    );
    server.listen(3000, process.env.HOST ?? '127.0.0.1');
    await once(server, 'listening');
    console.log('FormPilot API http://127.0.0.1:3000/health');

    const shutdown = () => server.close();
    process.once('SIGINT', shutdown);
    process.once('SIGTERM', shutdown);
    await once(server, 'close');
  } finally {
    await pool.end();
  }
}
