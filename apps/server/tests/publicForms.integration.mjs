import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createAppServer } from '../src/index.ts';
import { MemoryDraftRepository } from '../src/drafts/memoryDraftRepository.ts';
import { createPublicForms } from '../src/publicForms.ts';
import { createPool } from '../src/db/pool.ts';
import { parseEnv } from '../src/config/env.ts';
import { loadMigrations } from '../src/db/migrate.ts';

test('公开链接只返回发布快照；提交绑定原版本并按请求编号去重', async (t) => {
  const pool = createPool(parseEnv(process.env));
  t.after(() => pool.end());
  const client = await pool.connect();
  const server = createAppServer(new MemoryDraftRepository(), createPublicForms(client));
  try {
    await client.query('BEGIN');
    const ns = 'test_public_' + randomUUID().replaceAll('-', '');
    await client.query('CREATE SCHEMA ' + ns);
    await client.query('SET LOCAL search_path TO ' + ns);
    for (const migration of await loadMigrations()) await client.query(migration.sql);
    await client.query("INSERT INTO drafts(id,title,config) VALUES ('a','草稿','{}')");
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const url = 'http://127.0.0.1:' + server.address().port + '/api/forms/a';
    assert.equal((await fetch(url)).status, 404);
    const config = {
      fields: [{ id: 'score', label: '分数', type: 'number', min: 0, max: 10, required: true }],
    };
    await client.query(
      "INSERT INTO published_versions(form_id,title,config,version,draft_version) VALUES ('a','旧版',$1,1,1),('a','新版',$2,2,2)",
      [config, { fields: [] }],
    );
    assert.equal((await (await fetch(url)).json()).data.schema.title, '新版');
    const requestId = randomUUID();
    const post = (score, version = 1) =>
      fetch(url + '/submissions', {
        method: 'POST',
        body: JSON.stringify({ requestId, version, answers: { score, unknown: 'X' } }),
      });
    assert.equal((await post('12')).status, 400);
    assert.equal((await post('9', 3)).status, 404);
    const receipt = await (await post('9')).json();
    assert.ok(receipt.data.id);
    assert.deepEqual(await (await post('9')).json(), receipt);
    assert.equal((await post('8')).status, 409);
    assert.deepEqual(
      (
        await client.query(
          'SELECT answers,version FROM submissions s JOIN published_versions p ON s.published_version_id=p.id',
        )
      ).rows,
      [{ answers: { score: '9' }, version: 1 }],
    );
  } finally {
    server.close();
    await client.query('ROLLBACK');
    client.release();
  }
});
