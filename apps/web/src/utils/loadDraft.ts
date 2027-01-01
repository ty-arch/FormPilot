import type { FormSchema, FormValues } from '../types/form';
import { readLegacyDraft } from './readLegacyDraft';

export const schemaKey = (id: string) => `formpilot:schema:${id}:v3`;
export const valuesKey = (id: string) => `formpilot:values:userId:${id}:v2`;

type DraftResult<T> =
  | { status: 'success'; data: T }
  | { status: 'empty' }
  | { status: 'corrupted'; raw: string; key: string; label: string }
  | { status: 'unavailable'; error: unknown };

function readDraft<T>(
  key: string,
  label: string,
  valid: (value: unknown) => value is T,
): DraftResult<T> {
  let raw: string | null;
  try {
    raw = localStorage.getItem(key);
  } catch (error) {
    return { status: 'unavailable', error };
  }
  if (raw === null) return { status: 'empty' };
  try {
    const value: unknown = JSON.parse(raw);
    if (valid(value)) return { status: 'success', data: value };
  } catch {
    // 格式错误和结构错误都需要保留原文。
  }
  return { status: 'corrupted', raw, key, label };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function validField(field: unknown) {
  if (
    !isRecord(field) ||
    typeof field.id !== 'string' ||
    !field.id.trim() ||
    typeof field.label !== 'string' ||
    typeof field.required !== 'boolean' ||
    (field.disabled !== undefined && typeof field.disabled !== 'boolean')
  )
    return false;
  if (field.type === 'date')
    return (
      (field.min === undefined || typeof field.min === 'string') &&
      (field.max === undefined || typeof field.max === 'string')
    );
  if (field.placeholder !== undefined && typeof field.placeholder !== 'string') return false;
  if (field.type === 'number')
    return (
      (field.min === undefined || typeof field.min === 'number') &&
      (field.max === undefined || typeof field.max === 'number')
    );
  if (field.type === 'input' || field.type === 'textarea')
    return field.maxLength === undefined || typeof field.maxLength === 'number';
  return (
    (field.type === 'select' || field.type === 'radio' || field.type === 'checkbox') &&
    Array.isArray(field.options) &&
    field.options.length > 0 &&
    field.options.every(
      (option: unknown) =>
        isRecord(option) && typeof option.label === 'string' && typeof option.value === 'string',
    )
  );
}

export interface LocalDraft {
  schema: FormSchema;
  confirmedVersion: number;
  dirty: boolean;
}

export function loadDraft(initial: FormSchema, restoreV2 = false) {
  const validSchema = (draft: unknown): draft is FormSchema =>
    isRecord(draft) &&
    draft.id === initial.id &&
    typeof draft.title === 'string' &&
    (draft.description === undefined || typeof draft.description === 'string') &&
    Array.isArray(draft.fields) &&
    draft.fields.every(validField) &&
    new Set(draft.fields.map((field) => field.id)).size === draft.fields.length;
  const schema = restoreV2
    ? { status: 'empty' as const }
    : readDraft(
        schemaKey(initial.id),
        '表单配置',
        (value): value is LocalDraft =>
          isRecord(value) &&
          validSchema(value.schema) &&
          typeof value.confirmedVersion === 'number' &&
          Number.isSafeInteger(value.confirmedVersion) &&
          value.confirmedVersion >= 0 &&
          typeof value.dirty === 'boolean',
      );
  if (schema.status === 'unavailable' || schema.status === 'corrupted') return schema;

  const values = readDraft(
    valuesKey(initial.id),
    '填写数据',
    (data): data is FormValues =>
      isRecord(data) && Object.values(data).every((value) => typeof value === 'string'),
  );
  if (values.status === 'unavailable' || values.status === 'corrupted') return values;

  if (schema.status === 'success') {
    return {
      status: 'ready' as const,
      schema: schema.data.schema,
      confirmedVersion: schema.data.confirmedVersion,
      dirty: schema.data.dirty,
      formValues: values.status === 'success' ? values.data : {},
    };
  }

  // 只有 v3 缺失时才迁移，保留原文件。v1/v2 没有服务端版本，不能自动覆盖。
  const old = readDraft(`formpilot:schema:${initial.id}:v2`, '旧版表单配置', validSchema);
  if (old.status === 'corrupted' || old.status === 'unavailable') return old;
  const legacy = readLegacyDraft(initial);
  return {
    status: 'ready' as const,
    schema: old.status === 'success' ? old.data : legacy.schema,
    confirmedVersion: 0,
    dirty: old.status === 'success' || legacy.migrated === true,
    formValues: values.status === 'success' ? values.data : legacy.values,
  };
}
