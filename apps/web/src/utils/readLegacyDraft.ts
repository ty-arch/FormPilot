import type { FormSchema, FormValues } from '../types/form';
import { createOption } from './createField';

// 仅首次升级时读取旧草稿。保留 v1，避免覆盖用户原来的数据。
export function readLegacyDraft(initial: FormSchema): {
  schema: FormSchema;
  values: FormValues;
  migrated?: boolean;
} {
  const fallback = { schema: initial, values: {} };
  try {
    const schemaKey = `formpilot:schema:${initial.id}`;
    if (localStorage.getItem(`${schemaKey}:v2`) !== null) return fallback;
    const raw = localStorage.getItem(`${schemaKey}:v1`);
    const schema: FormSchema = raw ? JSON.parse(raw) : structuredClone(initial);
    const values: FormValues = JSON.parse(
      localStorage.getItem(`formpilot:values:userId:${initial.id}:v1`) ?? '{}',
    );
    for (const field of schema.fields) {
      if (field.type !== 'select') continue;
      field.options = field.options.map((option) =>
        typeof option === 'string' ? createOption(option) : option,
      );
      if (!field.options.length) field.options.push(createOption('选项一'));
      const previous = values[field.id];
      const match = field.options.find((item) => item.label === previous);
      if (match) values[field.id] = match.value;
      else delete values[field.id];
    }
    return { schema, values, migrated: raw !== null };
  } catch (error) {
    console.error('旧草稿读取失败，保留原始缓存', error);
    return fallback;
  }
}
