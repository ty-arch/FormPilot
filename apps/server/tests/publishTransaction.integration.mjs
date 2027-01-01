import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { Pool } from 'pg';
import { parseEnv } from '../src/config/env.ts';
import { createPool } from '../src/db/pool.ts';
import { runMigrations } from '../src/db/migrate.ts';
import { PostgresDraftRepository } from '../src/drafts/postgresDraftRepository.ts';
import { createPublishedVersionReader } from '../src/publishing/postgresPublishedVersionRepository.ts';
import { createPublishTransaction } from '../src/publishing/publishTransaction.ts';

test('发布事务与另一个连接隔离，失败回滚，成功后可按两种版本号读回', async (t) => {
  const env = parseEnv(process.env);
  const admin = createPool(env);
  const namespace = 'test_tx_' + randomUUID().replaceAll('-', '');
  t.after(() => admin.end());
  await admin.query('CREATE SCHEMA ' + namespace);
  const pool = new Pool({
    host: env.PGHOST,
    port: env.PGPORT,
    database: env.PGDATABASE,
    user: env.PGUSER,
    password: env.PGPASSWORD,
    options: '-c search_path=' + namespace,
    max: 2,
    connectionTimeoutMillis: 3000,
    statement_timeout: 5000,
  });
  try {
    await runMigrations(pool);
    const drafts = new PostgresDraftRepository(pool);
    const reader = createPublishedVersionReader(pool);
    const run = createPublishTransaction(pool);
    const id = "Tom's 表单";
    const schema = {
      id,
      title: '报名表',
      description: '请填写',
      fields: [{ id: 'name', type: 'input', label: '姓名', required: true }],
    };
    await drafts.saveIfVersionMatches(schema, 0);
    const { draft } = await drafts.saveIfVersionMatches({ ...schema, title: '第二稿' }, 1);
    assert.equal(await reader.findLatest(id), undefined);
    const failure = new Error('模拟后续写入失败');
    await assert.rejects(
      run(async ({ drafts, versions }) => {
        assert.equal(await drafts.findByIdForUpdate('missing'), undefined);
        const locked = await drafts.findByIdForUpdate(id);
        assert.deepEqual(locked, draft);
        await assert.rejects(
          pool.query('SELECT id FROM drafts WHERE id = $1 FOR UPDATE NOWAIT', [id]),
          { code: '55P03' },
        );
        const saved = await versions.create(locked, 1);
        assert.deepEqual(await versions.findLatest(id), saved);
        assert.equal(await reader.findLatest(id), undefined);
        throw failure;
      }),
      (error) => error === failure,
    );
    assert.equal(await reader.findLatest(id), undefined);

    const save = (version) =>
      run(async ({ drafts, versions }) =>
        versions.create(await drafts.findByIdForUpdate(id), version),
      );
    const first = await save(1);
    assert.deepEqual(first.schema, draft.schema);
    assert.equal(first.draftVersion, 2);
    assert.equal(first.version, 1);
    await drafts.saveIfVersionMatches({ ...schema, title: '第三稿' }, 2);
    const second = await save(2);
    assert.equal(second.schema.title, '第三稿');
    assert.deepEqual(await reader.findLatest(id), second);
    assert.deepEqual(await reader.findByVersion(id, 1), first);
    assert.deepEqual(await reader.findByDraftVersion(id, 2), first);
    assert.equal(await reader.findByVersion('other', 1), undefined);
    assert.equal(await reader.findByDraftVersion(id, 1), undefined);
    await pool.query("UPDATE published_versions SET config = '{}' WHERE id = $1", [first.id]);
    await assert.rejects(reader.findByVersion(id, 1), /schema.fields/);
  } finally {
    await pool.end();
    await admin.query('DROP SCHEMA ' + namespace + ' CASCADE');
  }
});
