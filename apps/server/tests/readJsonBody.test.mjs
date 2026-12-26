import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import test from 'node:test';
import { readJsonBody } from '../src/readJsonBody.ts';

function read(parts, maxBytes = 1024) {
  return readJsonBody(Readable.from(parts.map((part) => Buffer.from(part))), maxBytes);
}

test('多段 JSON 对象', async () => {
  assert.deepEqual(await read(['{"version":', '0}']), { ok: true, data: { version: 0 } });
});

test('中文和 emoji 均跨块', async () => {
  const bytes = Buffer.from('"你😀"');
  const parts = [bytes.subarray(0, 3), bytes.subarray(3, 6), bytes.subarray(6)];
  assert.deepEqual(await read(parts), { ok: true, data: '你😀' });
});

test('null 是合法 JSON', async () => {
  assert.deepEqual(await read(['null']), { ok: true, data: null });
});

test('空请求体', async () => {
  assert.deepEqual(await read([]), { ok: false, code: 'INVALID_JSON' });
});

test('语法错误', async () => {
  assert.deepEqual(await read(['{"id":}']), { ok: false, code: 'INVALID_JSON' });
});

test('恰好达到上限，双引号也占字节', async () => {
  assert.deepEqual(await read(['"你"'], 5), { ok: true, data: '你' });
});

test('单块超出一个字节', async () => {
  assert.deepEqual(await read(['"你"'], 4), { ok: false, code: 'PAYLOAD_TOO_LARGE' });
});

test('累计超限后不再读取下一块', async () => {
  async function* chunks() {
    yield Buffer.from('12');
    yield Buffer.from('34');
    throw new Error('超限后仍在读取');
  }
  assert.deepEqual(await readJsonBody(chunks(), 3), { ok: false, code: 'PAYLOAD_TOO_LARGE' });
});

test('读取异常原样抛出', async () => {
  async function* broken() {
    yield Buffer.from('{');
    throw new Error('连接中断');
  }
  await assert.rejects(readJsonBody(broken(), 100), /连接中断/);
});
