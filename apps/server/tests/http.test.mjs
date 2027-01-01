import assert from 'node:assert/strict';
import { once } from 'node:events';
import { IncomingMessage, ServerResponse } from 'node:http';
import { Socket } from 'node:net';
import { test } from 'node:test';
import { createDraftService } from '../src/drafts/draftService.ts';
import { MemoryDraftRepository } from '../src/drafts/memoryDraftRepository.ts';
import { handleRequest } from '../src/handleRequest.ts';
import { handleRequestError, createAppServer } from '../src/index.ts';

// 每个用例独享一个服务，同一用例的多次请求共享仓库。
const servers = new WeakMap();
async function request(t, method, path, body) {
  let server = servers.get(t);
  if (!server) {
    server = createAppServer(new MemoryDraftRepository());
    servers.set(t, server);
    server.listen(0, '127.0.0.1');
    t.after(() => server.close());
    await once(server, 'listening');
  }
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

test('就绪检查随依赖恢复，数据库异常不泄露信息也不影响存活检查', async (t) => {
  let offline = true;
  const server = createAppServer(new MemoryDraftRepository(), undefined, async () => {
    if (offline) throw new Error('private database detail');
  });
  server.listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  const url = 'http://127.0.0.1:' + server.address().port;
  const failed = await fetch(url + '/ready');
  assert.equal(failed.status, 503);
  assert.deepEqual(await failed.json(), { ok: false });
  assert.equal((await fetch(url + '/health')).status, 200);
  assert.equal((await fetch(url + '/ready', { method: 'POST' })).status, 405);
  offline = false;
  const ready = await fetch(url + '/ready');
  assert.equal(ready.status, 200);
  assert.equal(ready.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await ready.json(), { ok: true });
});

test('POST /health 仅允许 GET', async (t) => {
  const res = await request(t, 'POST', '/health');
  assert.equal(res.status, 405);
  assert.equal(res.headers.get('allow'), 'GET');
});

test('PUT 读取失败时异常传递到入口，返回 500 并隐藏异常详情', async (t) => {
  const log = t.mock.method(console, 'error', () => {});
  const server = createAppServer(new MemoryDraftRepository());
  server.prependListener('request', (req) => {
    req[Symbol.asyncIterator] = async function* () {
      yield Buffer.from('{');
      throw new Error('模拟内部异常');
    };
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

function put(t, id, version, overrides = {}) {
  const schema = { id, title: '员工调查', fields: [], ...overrides };
  return request(t, 'PUT', '/api/drafts/' + id, JSON.stringify({ schema, version }));
}

async function expectError(res, status, code) {
  assert.equal(res.status, status);
  const error = await res.json();
  assert.equal(error.code, code);
  assert.equal(typeof error.message, 'string');
  assert.ok(error.message.trim());
}

test('创建后可读取，查询参数不影响 ID，只保存 Zod 解析后的配置', async (t) => {
  const res = await put(t, 'create', 0, { title: '  报名表  ', extra: true });
  assert.equal(res.status, 201);
  const saved = await res.json();
  assert.equal(saved.code, 'OK');
  assert.equal(saved.data.version, 1);
  assert.deepEqual(saved.data.schema, { id: 'create', title: '报名表', fields: [] });
  assert.equal(new Date(saved.data.updatedAt).toISOString(), saved.data.updatedAt);
  const read = await request(t, 'GET', '/api/drafts/create?version=1');
  assert.equal(read.status, 200);
  assert.deepEqual(await read.json(), saved);
});

test('更新后版本递增，旧版本写入返回 409 并保留最新内容', async (t) => {
  assert.equal((await put(t, 'update', 0)).status, 201);
  const res = await put(t, 'update', 1, { title: '新标题' });
  assert.equal(res.status, 200);
  const saved = await res.json();
  assert.equal(saved.code, 'OK');
  assert.equal(saved.data.version, 2);
  assert.equal(saved.data.schema.title, '新标题');
  await expectError(await put(t, 'update', 1), 409, 'DRAFT_VERSION_CONFLICT');
  const read = await request(t, 'GET', '/api/drafts/update');
  assert.deepEqual(await read.json(), saved);
});

test('读取不存在的草稿', async (t) => {
  await expectError(await request(t, 'GET', '/api/drafts/missing'), 404, 'DRAFT_NOT_FOUND');
});

for (const method of ['GET', 'PUT']) {
  test(`${method} 拒绝空白 ID 和不合法的 URL 编码`, async (t) => {
    for (const id of ['%20', '%FF']) {
      const res = await request(t, method, '/api/drafts/' + id);
      await expectError(res, 400, 'INVALID_DRAFT_ID');
    }
  });
}

test('中文路径 ID 在保存和读取时使用相同的解码规则', async (t) => {
  const id = '报名表';
  const path = encodeURIComponent(id);
  const saved = await put(t, path, 0, { id });
  assert.equal(saved.status, 201);
  const read = await request(t, 'GET', '/api/drafts/' + path);
  assert.equal(read.status, 200);
  assert.deepEqual(await read.json(), await saved.json());
});

test('用非零版本更新不存在的草稿', async (t) => {
  await expectError(await put(t, 'gone', 3), 404, 'DRAFT_NOT_FOUND');
});

test('合法 JSON 但表单配置不合法，拒绝写入', async (t) => {
  await expectError(await put(t, 'invalid', 0, { title: '  ' }), 422, 'INVALID_DRAFT');
  await expectError(await request(t, 'GET', '/api/drafts/invalid'), 404, 'DRAFT_NOT_FOUND');
});

test('路径与表单 ID 不一致', async (t) => {
  await expectError(await put(t, 'target', 0, { id: 'other' }), 422, 'DRAFT_ID_MISMATCH');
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
  await handleRequest(createDraftService(new MemoryDraftRepository()), req, res);
  assert.equal(res.writableEnded, true, 'handleRequest 提前返回，请检查 Controller 的 Promise');
});
