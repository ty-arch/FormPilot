import assert from 'node:assert/strict';
import test from 'node:test';
import { loadMigrations, runMigrations } from '../src/db/migrate.ts';

const migrations = await loadMigrations();
const insert = 'INSERT INTO schema_migrations (filename) VALUES ($1)';

function mockPool(executed = [], failures = new Map()) {
  const calls = [];
  const pool = {
    async query(sql) {
      if (sql.includes('CREATE TABLE IF NOT EXISTS schema_migrations')) return;
      assert.equal(sql, 'SELECT filename FROM schema_migrations');
      return { rows: executed };
    },
    async connect() {
      calls.push('connect');
      return {
        async query(sql, params) {
          calls.push(params ? [sql, params] : sql);
          if (failures.has(sql)) throw failures.get(sql);
        },
        release(discard) {
          calls.push(discard ? 'discard' : 'release');
        },
      };
    },
  };
  return { pool, calls };
}

test('每份 SQL 与文件名记录在同一个独立事务中提交', async () => {
  assert.equal(migrations[0].filename, '001_create_drafts.sql');
  const { pool, calls } = mockPool();
  await runMigrations(pool);
  assert.deepEqual(
    calls,
    migrations.flatMap(({ sql, filename }) => [
      'connect',
      'BEGIN',
      sql,
      [insert, [filename]],
      'COMMIT',
      'release',
    ]),
  );
});

test('已执行的文件不再申请事务连接', async () => {
  const { pool, calls } = mockPool(migrations);
  await runMigrations(pool);
  assert.deepEqual(calls, []);
});

for (const sql of [migrations[0].sql, insert]) {
  test(`${sql === insert ? '记录文件名' : '执行 SQL'}失败时回滚、归还连接并抛出原始错误`, async () => {
    const error = new Error('failed');
    const { pool, calls } = mockPool([], new Map([[sql, error]]));
    await assert.rejects(runMigrations(pool), (cause) => cause === error);
    assert.deepEqual(calls.slice(-2), ['ROLLBACK', 'release']);
    assert.ok(!calls.includes('COMMIT'));
  });
}

test('回滚也失败时丢弃连接并保留两个错误', async () => {
  const failures = new Map([
    [insert, new Error('insert')],
    ['ROLLBACK', new Error('rollback')],
  ]);
  const { pool, calls } = mockPool([], failures);
  await assert.rejects(runMigrations(pool), (error) => {
    assert.deepEqual(error.errors, [...failures.values()]);
    return true;
  });
  assert.deepEqual(calls.slice(-2), ['ROLLBACK', 'discard']);
});
