import { strict as assert } from 'node:assert';
import { once } from 'node:events';
import { createServer } from 'node:http';
import test from 'node:test';
import { sendJson } from '../src/sendJson.ts';

async function request(t, handle) {
  let failure;
  const server = createServer((_req, res) => {
    try {
      handle(res);
      assert.ok(res.writableEnded, '响应尚未结束');
    } catch (error) {
      failure = error;
      if (!res.writableEnded) res.end();
    }
  });
  server.listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  const response = await fetch(`http://127.0.0.1:${server.address().port}/`);
  if (failure) throw failure;
  return response;
}

test('默认 200，中文 JSON 可正确解码', async (t) => {
  const data = { title: '员工调查' };
  const response = await request(t, (res) => sendJson(res, data));
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /^application\/json;\s*charset=utf-8$/i);
  assert.deepEqual(await response.json(), data);
});

test('405 附带 Allow 响应头', async (t) => {
  const data = { code: 'METHOD_NOT_ALLOWED' };
  const response = await request(t, (res) =>
    sendJson(res, data, { status: 405, headers: { Allow: 'GET, PUT' } }),
  );
  assert.equal(response.status, 405);
  assert.equal(response.headers.get('allow'), 'GET, PUT');
  assert.match(response.headers.get('content-type') ?? '', /^application\/json;\s*charset=utf-8$/i);
  assert.deepEqual(await response.json(), data);
});

test('循环引用的异常交给上层，仍能返回 500', async (t) => {
  const circular = {};
  circular.self = circular;
  const response = await request(t, (res) => {
    assert.throws(() => sendJson(res, circular), TypeError);
    assert.equal(res.headersSent, false);
    sendJson(res, { code: 'INTERNAL_ERROR' }, { status: 500 });
  });
  assert.equal(response.status, 500);
  assert.deepEqual(await response.json(), { code: 'INTERNAL_ERROR' });
});

test('已结束的响应保留首次结果', async (t) => {
  const response = await request(t, (res) => {
    res.end('first');
    sendJson(res, { value: 'second' });
  });
  assert.equal(await response.text(), 'first');
});

test('已发送响应头的流交给原调用方结束', async (t) => {
  const response = await request(t, (res) => {
    res.write('first');
    sendJson(res, { value: 'second' });
    assert.equal(res.writableEnded, false);
    res.end('last');
  });
  assert.equal(await response.text(), 'firstlast');
});
