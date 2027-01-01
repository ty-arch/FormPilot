import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  FormFieldSchema,
  validateForm,
  getSubmitValues,
  readChoices,
  writeChoices,
} from '../src/index.ts';
const base = { id: 'a', label: '回答', required: true };
const options = [
  { value: 'a,b', label: '一' },
  { value: 'c', label: '二' },
];
test('数字范围、文本长度和选项约束在前后端一致', () => {
  for (const [config, ok, invalid] of [
    [{ type: 'number', min: 0, max: 10 }, '0', ['-1', '11', 'Infinity', '0x2', 'NaN', ' ']],
    [{ type: 'textarea', maxLength: 2 }, '好', ['', 'abc']],
    [{ type: 'radio', options }, 'a,b', ['a', '']],
    [
      { type: 'checkbox', options },
      writeChoices(['a,b', 'c']),
      ['[]', 'null', 'x', '["c","c"]', '["d"]'],
    ],
  ]) {
    const field = FormFieldSchema.parse({ ...base, ...config });
    assert.deepEqual(validateForm([field], { a: ok }), {});
    for (const value of invalid) assert.ok(validateForm([field], { a: value }).a);
    assert.deepEqual(getSubmitValues([{ ...field, disabled: true }], { a: ok, unknown: '1' }), {});
  }
  assert.deepEqual(readChoices(writeChoices(['a,b'])), ['a,b']);
  assert.equal(
    FormFieldSchema.safeParse({ ...base, type: 'number', min: 5, max: 0 }).success,
    false,
  );
  assert.equal(
    FormFieldSchema.safeParse({ ...base, type: 'checkbox', options: [options[0], options[0]] })
      .success,
    false,
  );
});
