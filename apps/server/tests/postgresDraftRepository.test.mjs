import assert from 'node:assert/strict';
import test from 'node:test';
import {
  InvalidStoredDraftError,
  PostgresDraftRepository,
} from '../src/drafts/postgresDraftRepository.ts';

const row = {
  id: 'readingClub',
  title: '读书会',
  config: { fields: [] },
  version: 2,
  updated_at: new Date('2026-12-30T12:00:00+08:00'),
};

function repositoryWithRows(...rows) {
  return new PostgresDraftRepository({ query: async () => ({ rows }) });
}

test('空结果返回 undefined，含单引号的 ID 作为参数传递', async () => {
  const id = "Tom's form";
  const repo = new PostgresDraftRepository({
    async query(sql, params) {
      assert.match(sql, /WHERE id = \$1/i);
      assert.ok(!sql.includes(id));
      assert.deepEqual(params, [id]);
      return { rows: [] };
    },
  });
  assert.equal(await repo.findById(id), undefined);
});

test('采用独立列的 ID 和标题，保留描述，时间转为 UTC', async () => {
  const config = { id: 'old', title: '旧标题', fields: [], description: '欢迎参加' };
  const repo = repositoryWithRows({ ...row, config });
  assert.deepEqual(await repo.findById(row.id), {
    schema: { id: row.id, title: row.title, fields: [], description: '欢迎参加' },
    version: 2,
    updatedAt: '2026-12-30T04:00:00.000Z',
  });
});

test('空配置、非对象、非法日期和版本都视为存储数据错误', async () => {
  for (const invalid of [
    { config: null },
    { config: [] },
    { config: 'bad' },
    { config: {} },
    { updated_at: new Date(NaN) },
    { updated_at: null },
    { version: 0 },
  ]) {
    const repo = repositoryWithRows({ ...row, ...invalid });
    await assert.rejects(repo.findById(row.id), InvalidStoredDraftError);
  }
});

test('错误只包含问题路径，不包含草稿内容', async () => {
  const repo = repositoryWithRows({ ...row, config: { fields: 'private content' } });
  await assert.rejects(repo.findById(row.id), {
    name: 'InvalidStoredDraftError',
    message: '数据库草稿格式错误：schema.fields',
  });
});

test('连接失败和超时保留原始异常，不会误判为草稿不存在', async () => {
  for (const code of ['ECONNREFUSED', 'ETIMEDOUT']) {
    const failure = Object.assign(new Error('数据库连接失败'), { code });
    const repo = new PostgresDraftRepository({
      query: async () => {
        throw failure;
      },
    });
    await assert.rejects(repo.findById(row.id), (error) => error === failure);
  }
});
