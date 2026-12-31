import assert from 'node:assert/strict';
import test from 'node:test';
import { createDraftService } from '../src/drafts/draftService.ts';
import { MemoryDraftRepository } from '../src/drafts/memoryDraftRepository.ts';

function request(id, version = 0, title = '报名表') {
  return { schema: { id, title, fields: [] }, version };
}

test('查询不存在的草稿返回 undefined', async () => {
  const { getDraft } = createDraftService(new MemoryDraftRepository());
  assert.equal(await getDraft('missing'), undefined);
});

test('路径和配置 ID 不同，两边都不能写入', async () => {
  const { getDraft, saveDraft } = createDraftService(new MemoryDraftRepository());
  const result = await saveDraft('target', request('other'));
  assert.deepEqual(result, { status: 'fail', code: 'DRAFT_ID_MISMATCH' });
  assert.equal(await getDraft('target'), undefined);
  assert.equal(await getDraft('other'), undefined);
});

test('非零版本更新不存在的草稿，保留仓库的错误原因', async () => {
  const { saveDraft } = createDraftService(new MemoryDraftRepository());
  const result = await saveDraft('gone', request('gone', 3));
  assert.deepEqual(result, { status: 'fail', code: 'DRAFT_NOT_FOUND' });
});

test('创建和更新后可以读回最新草稿', async () => {
  const { getDraft, saveDraft } = createDraftService(new MemoryDraftRepository());
  const created = await saveDraft('edit', request('edit'));
  assert.equal(created.type, 'CREATE');
  assert.equal(created.draft.version, 1);
  assert.deepEqual(await getDraft('edit'), created.draft);
  const updated = await saveDraft('edit', request('edit', 1, '新标题'));
  assert.equal(updated.type, 'UPDATE');
  assert.equal(updated.draft.version, 2);
  assert.equal(updated.draft.schema.title, '新标题');
  assert.deepEqual(await getDraft('edit'), updated.draft);
});

test('冲突返回当前版本，不覆盖已有草稿', async () => {
  const { getDraft, saveDraft } = createDraftService(new MemoryDraftRepository());
  const created = await saveDraft('conflict', request('conflict'));
  const result = await saveDraft('conflict', request('conflict', 0, '旧版本重试'));
  assert.deepEqual(result, {
    status: 'fail',
    code: 'DRAFT_VERSION_CONFLICT',
    currentVersion: 1,
  });
  assert.deepEqual(await getDraft('conflict'), created.draft);
});
