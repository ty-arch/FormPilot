import assert from 'node:assert/strict';
import test from 'node:test';

function form(title = '员工调查', id = '42') {
  return { id, title, fields: [{ id: 'name', type: 'input', label: '姓名', required: true }] };
}

export function testDraftRepository(createRepository) {
  test('空仓库查不到草稿', async (t) => {
    const repo = await createRepository(t);
    assert.equal(await repo.findById('42'), undefined);
  });

  test('首次创建返回完整草稿，时间为 ISO 格式', async (t) => {
    const repo = await createRepository(t);
    const result = await repo.saveIfVersionMatches(form(), 0);
    assert.equal(result.status, 'success');
    assert.equal(result.type, 'CREATE');
    assert.equal(result.draft.version, 1);
    assert.deepEqual(result.draft.schema, form());
    assert.equal(new Date(result.draft.updatedAt).toISOString(), result.draft.updatedAt);
    assert.deepEqual(await repo.findById('42'), result.draft);
  });

  test('不存在时不能从非零版本开始', async (t) => {
    const repo = await createRepository(t);
    assert.deepEqual(await repo.saveIfVersionMatches(form(), 3), {
      status: 'fail',
      code: 'DRAFT_NOT_FOUND',
    });
    assert.equal(await repo.findById('42'), undefined);
  });

  test('版本匹配时替换配置并递增版本，其他 ID 不受影响', async (t) => {
    const repo = await createRepository(t);
    await repo.saveIfVersionMatches(form(), 0);
    await repo.saveIfVersionMatches(form('另一份', '43'), 0);
    const result = await repo.saveIfVersionMatches(form('新标题'), 1);
    assert.equal(result.status, 'success');
    assert.equal(result.type, 'UPDATE');
    assert.equal(result.draft.version, 2);
    assert.deepEqual(result.draft.schema, form('新标题'));
    assert.deepEqual(await repo.findById('42'), result.draft);
    assert.deepEqual((await repo.findById('43')).schema, form('另一份', '43'));
  });

  for (const version of [0, 1, 3]) {
    test(`当前版本 2，提交版本 ${version} 应冲突并保留原数据`, async (t) => {
      const repo = await createRepository(t);
      await repo.saveIfVersionMatches(form(), 0);
      await repo.saveIfVersionMatches(form('已保存'), 1);
      const before = structuredClone(await repo.findById('42'));
      assert.deepEqual(await repo.saveIfVersionMatches(form('覆盖'), version), {
        status: 'fail',
        code: 'DRAFT_VERSION_CONFLICT',
        currentVersion: 2,
      });
      assert.deepEqual(await repo.findById('42'), before);
    });
  }

  for (const source of ['传入的配置', '保存返回值', '查询返回值']) {
    test(`修改${source}里的嵌套字段不会污染仓库`, async (t) => {
      const repo = await createRepository(t);
      const input = form();
      const result = await repo.saveIfVersionMatches(input, 0);
      const sources = {
        传入的配置: input,
        保存返回值: result.draft.schema,
        查询返回值: (await repo.findById('42')).schema,
      };
      sources[source].fields[0].label = '被修改';
      assert.deepEqual((await repo.findById('42')).schema, form());
    });
  }

  test('同一版本连续发起两次保存，只有一次成功', async (t) => {
    const repo = await createRepository(t);
    await repo.saveIfVersionMatches(form(), 0);
    const results = await Promise.all([
      repo.saveIfVersionMatches(form('A'), 1),
      repo.saveIfVersionMatches(form('B'), 1),
    ]);
    const successes = results.filter((item) => item.status === 'success');
    assert.equal(successes.length, 1);
    assert.equal(successes[0].draft.version, 2);
    assert.deepEqual(await repo.findById('42'), successes[0].draft);
    assert.equal(results.find((item) => item.status === 'fail').code, 'DRAFT_VERSION_CONFLICT');
  });
}
