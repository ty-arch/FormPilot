import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { parseEnv } from '../src/config/env.ts';
import { loadMigrations } from '../src/db/migrate.ts';
import { createPool } from '../src/db/pool.ts';

test('发布快照按表单隔离，约束阻止重复发布、无效数据和误删草稿', async (t) => {
  const pool = createPool(parseEnv(process.env));
  t.after(() => pool.end());
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const namespace = 'test_publish_' + randomUUID().replaceAll('-', '');
    await client.query('CREATE SCHEMA ' + namespace);
    await client.query('SET LOCAL search_path TO ' + namespace);
    for (const migration of await loadMigrations()) {
      await client.query(migration.sql);
    }
    await client.query(`INSERT INTO drafts (id, title, config, version)
      VALUES ('A', '报名表', '{}', 3), ('B', '问卷', '{}', 3)`);

    const publish = (id, version, source, title = '报名表', config = '{}') =>
      client.query(
        `INSERT INTO published_versions (form_id, version, draft_version, title, config)
         VALUES ($1, $2, $3, $4, $5) RETURNING id, published_at`,
        [id, version, source, title, config],
      );
    const { rows } = await publish('A', 1, 3);
    assert.ok(rows[0].id);
    assert.ok(rows[0].published_at instanceof Date);
    await publish('B', 1, 3, '问卷');
    await client.query("UPDATE drafts SET title = '新标题', version = 4 WHERE id = 'A'");
    await publish('A', 2, 4, '新标题');
    const history = await client.query(
      "SELECT title FROM published_versions WHERE form_id = 'A' ORDER BY version",
    );
    assert.deepEqual(history.rows, [{ title: '报名表' }, { title: '新标题' }]);

    // 每次预期中的 SQL 错误后恢复事务，继续验证下一项约束。
    async function rejectWrite(write, code, constraint) {
      await client.query('SAVEPOINT before_write');
      await assert.rejects(write, constraint ? { code, constraint } : { code });
      await client.query('ROLLBACK TO SAVEPOINT before_write');
      await client.query('RELEASE SAVEPOINT before_write');
    }
    await rejectWrite(() => publish('A', 1, 5), '23505', 'published_versions_form_version_key');
    await rejectWrite(
      () => publish('A', 3, 3),
      '23505',
      'published_versions_form_draft_version_key',
    );
    await rejectWrite(() => publish('missing', 1, 1), '23503');
    await rejectWrite(() => client.query("DELETE FROM drafts WHERE id = 'A'"), '23001');
    await rejectWrite(() => publish('A', 0, 5), '23514');
    await rejectWrite(() => publish('A', 3, 0), '23514');
    await rejectWrite(() => publish('A', 3, 5, ' \t\n'), '23514');
    await rejectWrite(() => publish('A', 3, 5, 'a'.repeat(101)), '22001');
    await rejectWrite(() => publish('A', 3, 5, '标题', '[]'), '23514');
  } finally {
    try {
      await client.query('ROLLBACK');
    } finally {
      client.release(true);
    }
  }
});
