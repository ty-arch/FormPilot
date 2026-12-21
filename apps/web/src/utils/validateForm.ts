import type { FormField, FormValues, FormErrors } from '../types/form';

export function getDateRangeError(field: Extract<FormField, { type: 'date' }>, value: string) {
  if (!value || field.disabled) return;
  if (field.min && value < field.min) return `${field.label}不能早于 ${field.min}`;
  if (field.max && value > field.max) return `${field.label}不能晚于 ${field.max}`;
}

export default function validateForm(fields: FormField[], values: FormValues): FormErrors {
  const errors: FormErrors = {};
  fields.forEach((field) => {
    if (field.disabled) {
      return;
    }
    const value = Object.hasOwn(values, field.id) ? values[field.id] : '';
    if (field.required && !value.trim()) {
      errors[field.id] = `${field.label}字段必填`;
      return;
    }
    if (!value) return;
    if (field.type === 'select' && !field.options.some((option) => option.value === value)) {
      errors[field.id] = `请重新选择${field.label}`;
    }
    if (field.type === 'date') {
      const message = getDateRangeError(field, value);
      if (message) errors[field.id] = message;
    }
    if (
      typeof field.maxLength === 'number' &&
      Number.isInteger(field.maxLength) &&
      field.maxLength >= 0 &&
      value.length > field.maxLength
    ) {
      errors[field.id] = `${field.label}字段最大长度是${field.maxLength}`;
    }
  });
  return errors;
}
