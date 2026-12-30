import assert from 'node:assert/strict';
import test from 'node:test';
import { parseEnv } from '../src/config/env.ts';

const valid = {
  PGHOST: '127.0.0.1',
  PGPORT: '5433',
  PGDATABASE: 'formpilot',
  PGUSER: 'test_user',
  PGPASSWORD: '  test only  ',
};

test('去除普通配置两端空格，保留密码，忽略无关变量', () => {
  const source = {
    ...valid,
    PGHOST: ' 127.0.0.1 ',
    PGPORT: ' 5433 ',
    PGDATABASE: ' formpilot ',
    PGUSER: ' test_user ',
    OTHER: 'ignored',
  };
  assert.deepEqual(parseEnv(source), { ...valid, PGPORT: 5433 });
});

test('接受端口上下界', () => {
  for (const PGPORT of ['1', '65535']) {
    assert.equal(parseEnv({ ...valid, PGPORT }).PGPORT, Number(PGPORT));
  }
});

test('拒绝空值、越界端口、小数和非十进制整数写法', () => {
  for (const PGPORT of [
    undefined,
    '',
    ' ',
    '0',
    '-1',
    '65536',
    '65535.5',
    '1.5',
    'abc',
    '1e3',
    '0x10',
  ]) {
    assert.throws(() => parseEnv({ ...valid, PGPORT }), /PGPORT/);
  }
});

test('所有配置项都必须提供', () => {
  for (const key of Object.keys(valid)) {
    const source = { ...valid };
    delete source[key];
    assert.throws(() => parseEnv(source), new RegExp(key));
  }
});

test('同时报告全部错误字段，不泄露输入值', () => {
  assert.throws(
    () => parseEnv({ ...valid, PGHOST: ' ', PGPORT: 'invalid', PGDATABASE: '', PGUSER: ' ' }),
    { message: '环境变量配置错误：PGHOST、PGPORT、PGDATABASE、PGUSER' },
  );
  assert.throws(() => parseEnv({ ...valid, PGPASSWORD: '' }), {
    message: '环境变量配置错误：PGPASSWORD',
  });
});
