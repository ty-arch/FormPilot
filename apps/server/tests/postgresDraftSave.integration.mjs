import assert from 'node:assert/strict';
import test from 'node:test';
import { parseEnv } from '../src/config/env.ts';
import { PostgresDraftRepository } from '../src/drafts/postgresDraftRepository.ts';
import { testDraftRepository } from './draftRepository.contract.mjs';
import { Pool } from 'pg';

async function setup(t) {
  const env = parseEnv(process.env);
  // 临时表属于当前连接。限制搜索路径，连接意外断开后也不能写入 public.drafts。
  const pool = new Pool({
    host: env.PGHOST,
    port: env.PGPORT,
    user: env.PGUSER,
    password: env.PGPASSWORD,
    database: env.PGDATABASE,
    options: '-c search_path=pg_temp',
    max: 1,
    connectionTimeoutMillis: 3000,
  });
  t.after(() => pool.end());
  await pool.query('CREATE TEMP TABLE drafts (LIKE public.drafts INCLUDING ALL)');
  return { repo: new PostgresDraftRepository(pool), pool };
}

testDraftRepository(async (t) => (await setup(t)).repo);

const schema = { id: 'lab', title: '原始标题', fields: [] };

test('重复创建返回版本冲突，保留第一份草稿', async (t) => {
  const { repo } = await setup(t);
  const first = await repo.saveIfVersionMatches(schema, 0);
  assert.equal(first.draft.version, 1);
  assert.deepEqual(await repo.saveIfVersionMatches({ ...schema, title: '重复创建' }, 0), {
    status: 'fail',
    code: 'DRAFT_VERSION_CONFLICT',
    currentVersion: 1,
  });
  assert.deepEqual(await repo.findById(schema.id), first.draft);
});

test('更新递增版本并刷新时间，旧版本不能覆盖新内容', async (t) => {
  const { repo, pool } = await setup(t);
  const first = await repo.saveIfVersionMatches(schema, 0);
  await pool.query("UPDATE pg_temp.drafts SET updated_at = TIMESTAMPTZ '2000-01-01 00:00:00+00'");
  const saved = await repo.saveIfVersionMatches(
    { ...schema, title: '新标题' },
    first.draft.version,
  );
  assert.equal(saved.draft.version, 2);
  assert.notEqual(saved.draft.updatedAt, '2000-01-01T00:00:00.000Z');
  assert.equal(saved.draft.schema.title, '新标题');
  assert.deepEqual(await repo.saveIfVersionMatches(schema, 1), {
    status: 'fail',
    code: 'DRAFT_VERSION_CONFLICT',
    currentVersion: 2,
  });
  assert.deepEqual(await repo.findById(schema.id), saved.draft);
});

test('非零版本更新不存在的草稿返回 NOT_FOUND', async (t) => {
  const { repo } = await setup(t);
  assert.deepEqual(await repo.saveIfVersionMatches(schema, 3), {
    status: 'fail',
    code: 'DRAFT_NOT_FOUND',
  });
});
