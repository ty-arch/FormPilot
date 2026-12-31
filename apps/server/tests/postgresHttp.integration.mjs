import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import test from 'node:test';
import { Pool } from 'pg';
import { parseEnv } from '../src/config/env.ts';
import { createPool } from '../src/db/pool.ts';
import { PostgresDraftRepository } from '../src/drafts/postgresDraftRepository.ts';
import { createAppServer } from '../src/index.ts';

async function withServer(env, namespace, run) {
  const pool = new Pool({
    host: env.PGHOST,
    port: env.PGPORT,
    user: env.PGUSER,
    password: env.PGPASSWORD,
    database: env.PGDATABASE,
    options: '-c search_path=' + namespace,
    max: 2,
    connectionTimeoutMillis: 3000,
  });
  const server = createAppServer(new PostgresDraftRepository(pool));
  try {
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const url = 'http://127.0.0.1:' + server.address().port + '/api/drafts/lab';
    await run(async (title, version) => {
      const options =
        title === undefined
          ? {}
          : {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ schema: { id: 'lab', title, fields: [] }, version }),
            };
      const res = await fetch(url, { ...options, signal: AbortSignal.timeout(5000) });
      return { status: res.status, body: await res.json() };
    });
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await pool.end();
  }
}

test('HTTP 服务和连接池重建后草稿仍在，同版本并发更新只有一次成功', async () => {
  const env = parseEnv(process.env);
  const admin = createPool(env);
  // 临时表不能跨连接共享。仅使用测试生成的标识符，应用连接不搜索 public。
  const namespace = 'test_http_' + randomUUID().replaceAll('-', '');
  try {
    await admin.query('CREATE SCHEMA ' + namespace);
    try {
      await admin.query('CREATE TABLE ' + namespace + '.drafts (LIKE public.drafts INCLUDING ALL)');
      let created;
      await withServer(env, namespace, async (request) => {
        created = await request('报名表', 0);
        assert.equal(created.status, 201);
        assert.equal(created.body.data.version, 1);
      });
      await withServer(env, namespace, async (request) => {
        assert.deepEqual(await request(), { status: 200, body: created.body });
        const results = await Promise.all([request('标题 A', 1), request('标题 B', 1)]);
        const [saved, conflict] = results.sort((a, b) => a.status - b.status);
        assert.equal(saved.status, 200);
        assert.equal(saved.body.data.version, 2);
        assert.equal(conflict.status, 409);
        assert.equal(conflict.body.code, 'DRAFT_VERSION_CONFLICT');
        assert.deepEqual(await request(), saved);
      });
    } finally {
      await admin.query('DROP TABLE IF EXISTS ' + namespace + '.drafts');
      await admin.query('DROP SCHEMA ' + namespace);
    }
  } finally {
    await admin.end();
  }
});
