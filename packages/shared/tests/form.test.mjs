import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DateFieldSchema,
  InputFieldSchema,
  SelectFieldSchema,
  SelectOptionSchema,
} from '@formpilot/shared';

test('输入框允许省略可选配置', () => {
  assert.deepEqual(InputFieldSchema.parse({ type: 'input' }), { type: 'input' });
});

const option = { label: '线上', value: 'online' };
const select = { type: 'select', options: [option] };

test('选项保留名称和标识', () => {
  assert.deepEqual(SelectOptionSchema.parse(option), option);
});

for (const invalid of [{ label: '线上' }, { ...option, value: '' }, { ...option, label: 1 }]) {
  test(`拒绝无效选项 ${JSON.stringify(invalid)}`, () => {
    assert.equal(SelectOptionSchema.safeParse(invalid).success, false);
  });
}

test('下拉框允许一个选项', () => {
  assert.deepEqual(SelectFieldSchema.parse(select), select);
});

test('选项 label 可重复，value 不同即可', () => {
  const options = [option, { ...option, value: 'offline' }];
  assert.equal(SelectFieldSchema.safeParse({ ...select, options }).success, true);
});

test('同时标出每个重复值的具体位置', () => {
  const options = ['a', 'b', 'a', 'b'].map((value) => ({ label: value, value }));
  const result = SelectFieldSchema.safeParse({ ...select, options });
  assert.equal(result.success, false);
  assert.deepEqual(
    result.error.issues.map((issue) => issue.path),
    [
      ['options', 2, 'value'],
      ['options', 3, 'value'],
    ],
  );
});

for (const invalid of [
  { options: [] },
  { options: [{ label: '线上' }] },
  { type: 'input' },
  { maxLength: 5 },
  { min: '2026-01-01' },
  { max: '2026-02-01' },
]) {
  test(`下拉框拒绝 ${JSON.stringify(invalid)}`, () => {
    assert.equal(SelectFieldSchema.safeParse({ ...select, ...invalid }).success, false);
  });
}

test('日期允许省略范围或设置上下限', () => {
  for (const bounds of [{}, { min: '2026-01-01', max: '2026-02-01' }]) {
    const field = { type: 'date', ...bounds };
    assert.deepEqual(DateFieldSchema.parse(field), field);
  }
});

test('允许只设置一端或限定同一天', () => {
  const day = '2028-02-29';
  for (const bounds of [{ min: day }, { max: day }, { min: day, max: day }]) {
    assert.equal(DateFieldSchema.safeParse({ type: 'date', ...bounds }).success, true);
  }
});

for (const [bounds, path] of [
  [{ min: '2026-02-29' }, 'min'],
  [{ max: '2026-3-1' }, 'max'],
  [{ min: '2026-04-02', max: '2026-04-01' }, 'max'],
]) {
  test(`日期错误定位到 ${path}，输入 ${JSON.stringify(bounds)}`, () => {
    const result = DateFieldSchema.safeParse({ type: 'date', ...bounds });
    assert.equal(result.success, false);
    assert.deepEqual(result.error.issues[0].path, [path]);
  });
}

for (const invalid of [
  { type: 'select' },
  { min: 1 },
  { max: 2 },
  { placeholder: '' },
  { maxLength: 1 },
  { options: [] },
]) {
  test(`日期拒绝 ${JSON.stringify(invalid)}`, () => {
    assert.equal(DateFieldSchema.safeParse({ type: 'date', ...invalid }).success, false);
  });
}

test('保留合法配置并过滤未知属性', () => {
  const input = { type: 'input', placeholder: '', maxLength: 20 };
  assert.deepEqual(InputFieldSchema.parse({ ...input, admin: true }), input);
});

for (const invalid of [
  { options: [] },
  { min: '2026-01-01' },
  { max: '2026-02-01' },
  { type: 'select' },
  { maxLength: '20' },
]) {
  test(`输入框拒绝 ${JSON.stringify(invalid)}`, () => {
    assert.equal(InputFieldSchema.safeParse({ type: 'input', ...invalid }).success, false);
  });
}
