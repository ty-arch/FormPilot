import assert from 'node:assert/strict';
import test from 'node:test';
import { DraftResponseSchema } from '@formpilot/shared';
import { request } from '../src/utils/request.ts';

const { AbortController, DOMException, ReadableStream, Response } = globalThis;
const url = '/api/drafts/42';
const draft = {
  schema: { id: '42', title: '调查', fields: [] },
  version: 1,
  updatedAt: '2026-12-26T08:00:00.000Z',
};

test('透传 PUT 配置，返回经过 Schema 清洗的完整成功响应', async (t) => {
  const options = {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ schema: draft.schema, version: 0 }),
    signal: new AbortController().signal,
  };
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ code: 'OK', data: { ...draft, extra: true } }, { status: 201 }),
  );
  const result = await request(url, DraftResponseSchema, options);
  assert.deepEqual(fetch.mock.calls[0].arguments, [url, options]);
  assert.deepEqual(result, { success: true, data: { code: 'OK', data: draft } });
});

for (const [status, code] of [
  [404, 'DRAFT_NOT_FOUND'],
  [409, 'DRAFT_VERSION_CONFLICT'],
]) {
  test(`保留 HTTP ${status} 及业务错误码`, async (t) => {
    const body = { code, message: '业务错误' };
    t.mock.method(globalThis, 'fetch', async () => Response.json(body, { status }));
    assert.deepEqual(await request(url, DraftResponseSchema), {
      success: false,
      error: { type: 'HTTP_ERROR', status, ...body },
    });
  });
}

for (const [name, response] of [
  ['网关 HTML', new Response('<html>502</html>', { status: 502 })],
  ['未知错误码', Response.json({ code: 'NEW_ERROR', message: '未知' }, { status: 500 })],
]) {
  test(`${name} 仍保留 HTTP 状态码`, async (t) => {
    t.mock.method(globalThis, 'fetch', async () => response);
    const result = await request(url, DraftResponseSchema);
    assert.equal(result.success, false);
    assert.equal(result.error.type, 'HTTP_ERROR');
    assert.equal(result.error.status, response.status);
    assert.equal(result.error.code, undefined);
  });
}

for (const [name, respond, type] of [
  ['200 返回 HTML', () => new Response('<html>'), 'PARSE_ERROR'],
  ['204 没有 JSON', () => new Response(null, { status: 204 }), 'PARSE_ERROR'],
  [
    '缺少版本',
    () => Response.json({ code: 'OK', data: { ...draft, version: undefined } }),
    'VALIDATION_ERROR',
  ],
  ['连接失败', () => Promise.reject(new TypeError('Failed to fetch')), 'NETWORK_ERROR'],
  [
    '响应体读取中断',
    () =>
      new Response(
        new ReadableStream({
          start(controller) {
            controller.error(new TypeError('terminated'));
          },
        }),
      ),
    'NETWORK_ERROR',
  ],
  [
    '读取响应体时取消',
    () =>
      new Response(
        new ReadableStream({
          start(controller) {
            controller.error(new DOMException('cancelled', 'AbortError'));
          },
        }),
      ),
    'ABORT_ERROR',
  ],
]) {
  test(name, async (t) => {
    t.mock.method(globalThis, 'fetch', respond);
    const result = await request(url, DraftResponseSchema);
    assert.equal(result.success, false);
    assert.equal(result.error.type, type);
  });
}

test('自定义取消原因也归为主动取消', async (t) => {
  const controller = new AbortController();
  t.mock.method(globalThis, 'fetch', async () => {
    controller.abort('切换表单');
    throw controller.signal.reason;
  });
  const result = await request(url, DraftResponseSchema, { signal: controller.signal });
  assert.equal(result.error.type, 'ABORT_ERROR');
});
