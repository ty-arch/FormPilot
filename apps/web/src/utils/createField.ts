import { assertNever } from './assertNever';
import type { FormField, SelectOption } from '../types/form';

export function createOption(label: string): SelectOption {
  return { label, value: crypto.randomUUID() };
}

export default function createField(type: FormField['type']): FormField {
  switch (type) {
    case 'input': {
      return {
        id: crypto.randomUUID(),
        type,
        label: '单行输入框',
        required: false,
        placeholder: '请输入',
      };
    }
    case 'select': {
      return {
        id: crypto.randomUUID(),
        type,
        label: '下拉选择',
        required: false,
        placeholder: '请选择',
        options: [createOption('选项一'), createOption('选项二')],
      };
    }
    case 'date': {
      return {
        id: crypto.randomUUID(),
        type,
        label: '日期选择',
        required: false,
      };
    }
    default:
      assertNever(type);
  }
}
