import assert from 'node:assert/strict';
import test from 'node:test';
import { editorReducer as reduce } from '../src/reducers/editorReducer.ts';

const name = { id: 'name', type: 'input', label: '姓名', required: true };
const city = {
  id: 'city',
  type: 'select',
  label: '城市',
  required: false,
  options: [{ label: '杭州', value: 'hz' }],
};
const schema = { id: '42', title: '报名', fields: [name, city] };
const initial = {
  schema,
  confirmedVersion: 5,
  dirty: false,
  selectedFieldId: 'name',
  formValues: { name: '小李', city: 'hz' },
  errors: {},
};
const rename = (label) => ({
  type: 'UPDATE_FIELD',
  fieldId: 'name',
  fieldType: 'input',
  patch: { label },
});
const saved = (submittedSchema, version) => ({ type: 'SAVE_SUCCESS', submittedSchema, version });
const remote = (patch, version = 6) => ({
  type: 'APPLY_REMOTE_DRAFT',
  draft: { schema: { ...schema, ...patch }, version, updatedAt: '2026-12-26T08:00:00.000Z' },
});

for (const action of [
  rename('昵称'),
  { type: 'ADD_FIELD', field: { ...name, id: 'other' } },
  { type: 'DELETE_FIELD', fieldId: 'city' },
  { type: 'MOVE_FIELD', fieldId: 'city', direction: 'up' },
]) {
  test(`${action.type} 标记配置待保存，不提前增加版本`, () => {
    const next = reduce(initial, action);
    assert.equal(next.dirty, true);
    assert.equal(next.confirmedVersion, 5);
    assert.notEqual(next.schema, schema);
  });
}

test('重复修改或越界移动保留原状态', () => {
  assert.equal(reduce(initial, rename(name.label)), initial);
  assert.equal(reduce(initial, { type: 'MOVE_FIELD', fieldId: 'name', direction: 'up' }), initial);
});

test('选中、填写和重置预览都不改变原来的同步标记', () => {
  for (const dirty of [false, true]) {
    let state = { ...initial, dirty };
    for (const action of [
      { type: 'SELECT_FIELD', fieldId: 'city' },
      { type: 'CHANGE_FIELD_VALUE', fieldId: 'name', value: '小王' },
      { type: 'RESET_FORM' },
    ]) {
      state = reduce(state, action);
      assert.equal(state.dirty, dirty);
      assert.equal(state.schema, schema);
    }
  }
});

test('A 保存时编辑为 AB，先确认版本 6，直到 AB 保存后才清除 dirty', () => {
  const a = reduce(initial, rename('A'));
  const ab = reduce(a, rename('AB'));
  const pending = reduce(ab, saved(a.schema, 6));
  assert.equal(pending.schema, ab.schema);
  assert.equal(pending.confirmedVersion, 6);
  assert.equal(pending.dirty, true);
  const done = reduce(pending, saved(ab.schema, 7));
  assert.equal(done.confirmedVersion, 7);
  assert.equal(done.dirty, false);
  assert.equal(reduce(done, saved(a.schema, 6)), done);
});

test('忽略其他表单的响应和过期的远程草稿', () => {
  assert.equal(reduce(initial, saved({ ...schema, id: 'other' }, 6)), initial);
  assert.equal(reduce(initial, remote({ id: 'other' })), initial);
  assert.equal(reduce(initial, remote({}, 4)), initial);
});

test('明确采用远程草稿时清理已删除字段和旧错误，保留禁用字段的填写值', () => {
  const state = { ...initial, dirty: true, errors: { name: '错误', city: '旧规则' } };
  const next = reduce(state, remote({ fields: [{ ...city, disabled: true }] }));
  assert.equal(next.confirmedVersion, 6);
  assert.equal(next.dirty, false);
  assert.equal(next.selectedFieldId, '');
  assert.deepEqual(next.formValues, { city: 'hz' });
  assert.deepEqual(next.errors, {});
  assert.equal(state.formValues.name, '小李');
});

test('远程更换字段类型和删除选项时移除失效值，保留仍存在的选中项', () => {
  const next = reduce(
    initial,
    remote({
      fields: [
        { ...name, type: 'date' },
        { ...city, options: [{ label: '苏州', value: 'sz' }] },
      ],
    }),
  );
  assert.equal(next.selectedFieldId, 'name');
  assert.deepEqual(next.formValues, {});
});
