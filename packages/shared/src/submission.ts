import { z } from 'zod';
import { createApiResponseSchema } from './draft.ts';
import type { FormField } from './form.ts';

export const SubmissionSchema = z.object({
  version: z.int().positive().max(2147483647),
  requestId: z.uuid(),
  answers: z.record(z.string(), z.string()),
});
export type Submission = z.infer<typeof SubmissionSchema>;
export const ReceiptSchema = createApiResponseSchema(z.object({ id: z.uuid() }));

export function getDateRangeError(field: Extract<FormField, { type: 'date' }>, value: string) {
  if (!value || field.disabled) return;
  if (!z.iso.date().safeParse(value).success) return `请填写有效的${field.label}`;
  if (field.min && value < field.min) return `${field.label}不能早于 ${field.min}`;
  if (field.max && value > field.max) return `${field.label}不能晚于 ${field.max}`;
}

type Answers = Record<string, string>;

export function getSubmitValues(fields: FormField[], values: Answers): Answers {
  return Object.fromEntries(
    fields
      .filter((f) => !f.disabled && Object.hasOwn(values, f.id))
      .map((f) => [f.id, values[f.id]]),
  );
}

// 保持 v2 填写值的字符串协议，选项值允许含逗号等分隔符。
export function readChoices(value: string): string[] | null {
  if (!value) return [];
  try {
    const choices: unknown = JSON.parse(value);
    return Array.isArray(choices) &&
      choices.every((item) => typeof item === 'string') &&
      new Set(choices).size === choices.length
      ? choices
      : null;
  } catch {
    return null;
  }
}
export function writeChoices(values: string[]) {
  return values.length ? JSON.stringify(values) : '';
}

export function validateForm(fields: FormField[], values: Answers): Answers {
  const errors: Answers = Object.create(null);
  for (const field of fields) {
    if (field.disabled) continue;
    const value = Object.hasOwn(values, field.id) ? values[field.id] : '';
    if (field.required && !value.trim()) {
      errors[field.id] = `${field.label}字段必填`;
      continue;
    }
    if (!value) continue;
    if (field.type === 'checkbox') {
      const choices = readChoices(value);
      const allowed = new Set(field.options.map((o) => o.value));
      if (!choices || choices.some((v) => !allowed.has(v)))
        errors[field.id] = '请重新选择' + field.label;
      else if (field.required && !choices.length) errors[field.id] = field.label + '字段必填';
    }
    if (field.type === 'number') {
      const n = Number(value);
      if (!/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(value) || !Number.isFinite(n))
        errors[field.id] = '请填写有效的数字';
      else if (field.min !== undefined && n < field.min)
        errors[field.id] = field.label + '不能小于 ' + field.min;
      else if (field.max !== undefined && n > field.max)
        errors[field.id] = field.label + '不能大于 ' + field.max;
    }
    if (
      (field.type === 'select' || field.type === 'radio') &&
      !field.options.some((option) => option.value === value)
    ) {
      errors[field.id] = `请重新选择${field.label}`;
    }
    if (field.type === 'date') {
      const message = getDateRangeError(field, value);
      if (message) errors[field.id] = message;
    }
    if (
      (field.type === 'input' || field.type === 'textarea') &&
      field.maxLength !== undefined &&
      value.length > field.maxLength
    ) {
      errors[field.id] = `${field.label}字段最大长度是${field.maxLength}`;
    }
  }
  return { ...errors };
}
