import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer, IncomingMessage, ServerResponse } from 'node:http';
import { Socket } from 'node:net';
import { test } from 'node:test';
import { handleRequest } from '../src/handleRequest.ts';
import { handleRequestError, server as app } from '../src/index.ts';

async function request(t, method, path, body) {
  const server = createServer((req, res) => {
    handleRequest(req, res).catch((error) => res.destroy(error));
  });
  server.listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  return fetch(`http://127.0.0.1:${server.address().port}${path}`, {
    method,
    body,
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(5000),
  });
}

test('GET /health', async (t) => {
  assert.equal((await request(t, 'GET', '/health')).status, 200);
});

test('POST /health 仅允许 GET', async (t) => {
  const res = await request(t, 'POST', '/health');
  assert.equal(res.status, 405);
  assert.equal(res.headers.get('allow'), 'GET');
});

test('PUT 读取失败时异常传递到入口，返回 500 并隐藏异常详情', async (t) => {
  const log = t.mock.method(console, 'error', () => {});
  const server = createServer((req, res) => {
    req[Symbol.asyncIterator] = async function* () {
      yield Buffer.from('{');
      throw new Error('模拟内部异常');
    };
    app.emit('request', req, res);
  });
  server.listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  const res = await fetch(`http://127.0.0.1:${server.address().port}/api/drafts/42`, {
    method: 'PUT',
    signal: AbortSignal.timeout(3000),
  });
  assert.equal(res.status, 500);
  assert.deepEqual(await res.json(), { code: 'INTERNAL_ERROR', message: '服务器内部错误' });
  assert.equal(log.mock.callCount(), 1);
});

test('已发送部分响应时中止连接', () => {
  const res = new ServerResponse(new IncomingMessage(new Socket()));
  res.write('partial');
  handleRequestError(res);
  assert.equal(res.destroyed, true);
});

test('已结束的响应不重复发送', () => {
  const res = new ServerResponse(new IncomingMessage(new Socket()));
  res.end('done');
  handleRequestError(res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.destroyed, false);
});

test('健康检查不匹配子路径', async (t) => {
  assert.equal((await request(t, 'GET', '/health/other')).status, 404);
});

test('读取草稿忽略查询参数', async (t) => {
  const res = await request(t, 'GET', '/api/drafts/42?version=1');
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { code: 'OK', data: { id: '42' } });
});

test('PUT 回显实际请求体', async (t) => {
  const body = { title: '员工调查', version: 0 };
  const res = await request(t, 'PUT', '/api/drafts/42', JSON.stringify(body));
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { code: 'OK', data: { id: '42', body } });
});

for (const [name, body, status, code] of [
  ['空请求体', '', 400, 'INVALID_JSON'],
  ['非法 JSON', '{', 400, 'INVALID_JSON'],
  ['超过 1 MiB', JSON.stringify('a'.repeat(1024 * 1024)), 413, 'PAYLOAD_TOO_LARGE'],
]) {
  test(name, async (t) => {
    const res = await request(t, 'PUT', '/api/drafts/42', body);
    assert.equal(res.status, status);
    assert.equal((await res.json()).code, code);
  });
}

test('POST 草稿返回 405 和 Allow 响应头', async (t) => {
  const res = await request(t, 'POST', '/api/drafts/42');
  assert.equal(res.status, 405);
  assert.equal(res.headers.get('allow'), 'GET, PUT');
});

test('未知路径返回 404', async (t) => {
  assert.equal((await request(t, 'GET', '/api/unknown')).status, 404);
});

test('等待 PUT 处理完成后 handleRequest 才返回', async (t) => {
  const socket = new Socket();
  t.after(() => socket.destroy());
  const req = new IncomingMessage(socket);
  req.method = 'PUT';
  req.url = '/api/drafts/42';
  const res = new ServerResponse(req);
  req.push(Buffer.from('{}'));
  req.push(null);
  await handleRequest(req, res);
  assert.equal(res.writableEnded, true, 'handleRequest 提前返回，请检查 Controller 的 Promise');
});
