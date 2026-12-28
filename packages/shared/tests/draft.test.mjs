import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ApiErrorSchema,
  createApiResponseSchema,
  DraftResponseSchema,
  DraftSchema,
  FormFieldSchema,
  FormSchema,
  SaveDraftRequestSchema,
} from '@formpilot/shared';

const input = { type: 'input', id: 'name', label: '姓名', required: true };
const date = { type: 'date', id: 'day', label: '日期', required: false };
const option = { label: '线上', value: 'online' };
const select = { type: 'select', id: 'mode', label: '方式', required: true, options: [option] };
const form = { id: '42', title: '报名表', fields: [input, date, select] };

function errorPaths(schema, data) {
  const result = schema.safeParse(data);
  assert.equal(result.success, false, '应拒绝无效数据');
  return result.error.issues.map((issue) => issue.path);
}

for (const field of form.fields) {
  test(`${field.type} 保留公共属性和专属属性`, () => {
    assert.deepEqual(FormFieldSchema.parse(field), field);
  });
}

for (const invalid of [
  { id: '  ' },
  { label: 1 },
  { required: 'true' },
  { disabled: 1 },
  { type: 'unknown' },
  { options: [] },
]) {
  test(`完整字段拒绝 ${JSON.stringify(invalid)}`, () => {
    assert.equal(FormFieldSchema.safeParse({ ...input, ...invalid }).success, false);
  });
}

test('草稿允许空字段列表，标题先去空白再检查 100 字边界', () => {
  const title = '表'.repeat(100);
  const draft = { ...form, title, fields: [] };
  assert.deepEqual(FormSchema.parse({ ...draft, title: ` ${title} ` }), draft);
});

for (const invalid of [
  { id: ' ' },
  { title: '  ' },
  { title: '表'.repeat(101) },
  { description: 1 },
  { fields: {} },
]) {
  test(`表单拒绝无效的 ${Object.keys(invalid)[0]}，值为 ${JSON.stringify(Object.values(invalid)[0])}`, () => {
    assert.equal(FormSchema.safeParse({ ...form, ...invalid }).success, false);
  });
}

test('不同字段类型共用 ID 也算重复，标出所有后续重复项', () => {
  const fields = [input, { ...date, id: ' name ' }, { ...select, id: 'name' }];
  assert.deepEqual(errorPaths(FormSchema, { ...form, fields }), [
    ['fields', 1, 'id'],
    ['fields', 2, 'id'],
  ]);
});

test('组合后仍保留日期范围和选项重复校验，定位到请求体中的具体属性', () => {
  const fields = [
    input,
    { ...date, min: '2026-04-02', max: '2026-04-01' },
    { ...select, options: [option, option] },
  ];
  const body = { schema: { ...form, fields }, version: 0 };
  assert.deepEqual(errorPaths(SaveDraftRequestSchema, body), [
    ['schema', 'fields', 1, 'max'],
    ['schema', 'fields', 2, 'options', 1, 'value'],
  ]);
});

test('保存完整表单，过滤请求、表单和字段中多余的属性', () => {
  const schema = { ...form, extra: true, fields: [{ ...input, extra: true }, date, select] };
  const data = SaveDraftRequestSchema.parse({ schema, version: 0, ownerId: 'admin' });
  assert.deepEqual(data, { schema: form, version: 0 });
});

test('不能把单个字段当成完整表单保存', () => {
  assert.equal(SaveDraftRequestSchema.safeParse({ schema: input, version: 0 }).success, false);
});

for (const version of [0, 1, 101, Number.MAX_SAFE_INTEGER]) {
  test(`接受合法版本 ${version}`, () => {
    const body = { schema: form, version };
    assert.deepEqual(SaveDraftRequestSchema.parse(body), body);
  });
}

for (const version of [-1, 0.5, '1', undefined, Number.MAX_SAFE_INTEGER + 1]) {
  test(`拒绝非法版本 ${JSON.stringify(version)}`, () => {
    assert.deepEqual(errorPaths(SaveDraftRequestSchema, { schema: form, version }), [['version']]);
  });
}

const draft = { schema: form, version: 1, updatedAt: '2026-12-26T08:00:00.000Z' };

test('保存和读取成功时保留完整草稿及服务端时间戳', () => {
  const response = { code: 'OK', data: draft };
  assert.deepEqual(DraftResponseSchema.parse(response), response);
});

for (const version of [0, -1, 1.5, '1', Number.MAX_SAFE_INTEGER + 1]) {
  test(`响应拒绝非法版本 ${JSON.stringify(version)}`, () => {
    assert.deepEqual(errorPaths(DraftSchema, { ...draft, version }), [['version']]);
  });
}

for (const updatedAt of [undefined, '2026-12-26', '2026-12-26T08:00:00', '2026-02-30T08:00:00Z']) {
  test(`响应拒绝无效 UTC 时间 ${updatedAt}`, () => {
    assert.deepEqual(errorPaths(DraftSchema, { ...draft, updatedAt }), [['updatedAt']]);
  });
}

test('通用响应校验成功码，并按传入的 Schema 解析 data', () => {
  const response = createApiResponseSchema(FormSchema);
  assert.deepEqual(response.parse({ code: 'OK', data: form }).data, form);
  assert.deepEqual(errorPaths(response, { code: 'ERROR', data: form }), [['code']]);
  assert.deepEqual(errorPaths(response, { code: 'OK', data: { ...form, title: '' } }), [
    ['data', 'title'],
  ]);
});

test('识别版本冲突，拒绝未知错误码和缺失的错误消息', () => {
  const conflict = { code: 'DRAFT_VERSION_CONFLICT', message: '版本冲突' };
  assert.deepEqual(ApiErrorSchema.parse(conflict), conflict);
  assert.deepEqual(errorPaths(ApiErrorSchema, { ...conflict, code: 'DATABASE_UNAVAILABLE' }), [
    ['code'],
  ]);
  assert.deepEqual(errorPaths(ApiErrorSchema, { code: conflict.code }), [['message']]);
});
