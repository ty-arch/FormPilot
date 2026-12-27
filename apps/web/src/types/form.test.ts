import type { readingClubConfig } from '../schemas/readingClub';
import type {
  ChangeBaseProperty,
  ChangeProperty,
  FormField,
  FormSchema,
  FormValues,
  SelectOption,
} from './form';

export function checkOptionTypes(
  option: SelectOption,
  field: Extract<FormField, { type: 'select' }>,
) {
  option.label = '新名称';
  // @ts-expect-error 选项标识只读
  option.value = 'new-value';
  // @ts-expect-error 从下拉框访问选项时，其标识也应只读
  field.options[0].value = 'new-value';
}

// 仅用于 pnpm --filter @formpilot/web typecheck，不在业务代码中调用。
export function checkSchemaTypes(
  schema: FormSchema,
  field: FormField,
  config: typeof readingClubConfig,
) {
  const acceptField = (value: FormField) => value;
  const base = { id: 'method', label: '参与方式', required: true };
  const valid: FormSchema = config;
  const values: FormValues = { name: '张三', method: '线上' };

  acceptField({ ...base, type: 'input', maxLength: 30 });
  acceptField({ ...base, type: 'select', options: [{ label: '线上', value: 'online' }] });
  acceptField({ ...base, type: 'date', min: '2026-12-19', disabled: true });
  if (field.type === 'select') field.options.map((option) => option.label);

  // @ts-expect-error 下拉框必须提供选项
  acceptField({ ...base, type: 'select' });
  // @ts-expect-error 选项必须同时包含名称和标识
  acceptField({ ...base, type: 'select', options: ['线上'] });
  const invalidInput = { ...base, type: 'input' as const, options: ['线上'] };
  // @ts-expect-error 通过已有变量传递也应拒绝不属于输入框的 options
  acceptField(invalidInput);
  // @ts-expect-error 日期不支持 maxLength
  acceptField({ ...base, type: 'date', maxLength: 30 });
  // @ts-expect-error required 必须是布尔值
  acceptField({ ...base, type: 'input', required: 'true' });
  // @ts-expect-error 当前尚未支持 radio
  acceptField({ ...base, type: 'radio' });
  // @ts-expect-error 表单 ID 只读
  schema.id = 'other';
  // @ts-expect-error 通过完整表单访问时字段 ID 仍应只读
  schema.fields[0].id = 'other';
  if (schema.fields[0].type === 'select') {
    // @ts-expect-error 通过完整表单访问时选项标识仍应只读
    schema.fields[0].options[0].value = 'other';
  }
  // @ts-expect-error 字段 ID 只读
  field.id = 'other';
  // @ts-expect-error 当前表单填写值只支持字符串
  values.name = 123;
  return valid;
}

// 仅供类型检查，验证属性面板对字段类型和属性值的限制。
export function checkPropertyTypes(
  base: ChangeBaseProperty,
  input: ChangeProperty<'input'>,
  select: ChangeProperty<'select'>,
  date: ChangeProperty<'date'>,
) {
  base('required', true);
  input('placeholder', '');
  input('maxLength', 5);
  input('maxLength', undefined);
  // @ts-expect-error 公共属性不允许修改字段类型
  base('type', 'input');
  // @ts-expect-error 最大长度不接受字符串
  input('maxLength', '5');
  // @ts-expect-error 输入框不支持选项
  input('options', [{ label: 'A', value: 'a' }]);
  // @ts-expect-error 下拉框不支持最大长度
  select('maxLength', 5);
  // @ts-expect-error 日期字段不支持最大长度
  date('maxLength', 5);
}
