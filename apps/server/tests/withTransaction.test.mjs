import assert from 'node:assert/strict';
import test from 'node:test';
import { withTransaction } from '../src/db/withTransaction.ts';

function setup(failures = {}) {
  const calls = [];
  const client = {
    async query(sql) {
      calls.push(sql);
      if (failures[sql]) throw failures[sql];
    },
    release(destroy = false) {
      calls.push(destroy ? 'destroy' : 'release');
    },
  };
  const pool = {
    async connect() {
      if (failures.connect) throw failures.connect;
      return client;
    },
  };
  return { pool, client, calls };
}

test('等待回调完成再提交，返回原结果并归还一次连接', async () => {
  const { pool, client, calls } = setup();
  const result = await withTransaction(pool, async (tx) => {
    assert.equal(tx, client);
    await tx.query('first');
    await tx.query('second');
    return 42;
  });
  assert.equal(result, 42);
  assert.deepEqual(calls, ['BEGIN', 'first', 'second', 'COMMIT', 'release']);
});

test('连接获取失败时直接传播异常', async () => {
  const error = new Error('connect failed');
  const { pool, calls } = setup({ connect: error });
  await assert.rejects(withTransaction(pool, assert.fail), (e) => e === error);
  assert.deepEqual(calls, []);
});

for (const stage of ['BEGIN', 'write', 'COMMIT']) {
  test(stage + ' 失败后回滚，保留原异常并归还一次连接', async () => {
    const error = new Error(stage);
    const { pool, calls } = setup({ [stage]: error });
    await assert.rejects(withTransaction(pool, (tx) => tx.query('write')), (e) => e === error);
    const steps = ['BEGIN', 'write', 'COMMIT'];
    assert.deepEqual(calls, [...steps.slice(0, steps.indexOf(stage) + 1), 'ROLLBACK', 'release']);
  });
}

test('回滚失败时保留两个异常并销毁连接，不能放回池中复用', async () => {
  const write = new Error('write failed');
  const rollback = new Error('rollback failed');
  const { pool, calls } = setup({ write, ROLLBACK: rollback });
  await assert.rejects(withTransaction(pool, (tx) => tx.query('write')), (error) => {
    assert.ok(error instanceof AggregateError);
    assert.deepEqual(error.errors, [write, rollback]);
    return true;
  });
  assert.deepEqual(calls, ['BEGIN', 'write', 'ROLLBACK', 'destroy']);
});
