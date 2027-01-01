import type { FormField, SelectOption } from '../types/form';
export function createOption(label: string): SelectOption {
  return { label, value: crypto.randomUUID() };
}
function base(label: string) {
  return { id: crypto.randomUUID(), label, required: false };
}
function options() {
  return [createOption('选项一'), createOption('选项二')];
}
type Registry = {
  [K in FormField['type']]: {
    type: K;
    icon: string;
    label: string;
    create: () => Extract<FormField, { type: K }>;
  };
};
export const fieldRegistry = {
  input: {
    type: 'input',
    icon: 'T',
    label: '输入框',
    create: () => ({ ...base('单行输入框'), type: 'input', placeholder: '请输入' }),
  },
  select: {
    type: 'select',
    icon: '⌄',
    label: '选择器',
    create: () => ({
      ...base('下拉选择'),
      type: 'select',
      options: options(),
      placeholder: '请选择',
    }),
  },
  date: {
    type: 'date',
    icon: '日',
    label: '日期选择器',
    create: () => ({ ...base('日期选择'), type: 'date' }),
  },
  textarea: {
    type: 'textarea',
    icon: '¶',
    label: '多行文本',
    create: () => ({ ...base('多行文本'), type: 'textarea', placeholder: '请输入详细内容' }),
  },
  number: {
    type: 'number',
    icon: '#',
    label: '数字',
    create: () => ({ ...base('数字'), type: 'number', placeholder: '请输入数字' }),
  },
  radio: {
    type: 'radio',
    icon: '◉',
    label: '单选',
    create: () => ({ ...base('单选'), type: 'radio', options: options() }),
  },
  checkbox: {
    type: 'checkbox',
    icon: '☑',
    label: '多选',
    create: () => ({ ...base('多选'), type: 'checkbox', options: options() }),
  },
} satisfies Registry;
export default function createField(type: FormField['type']): FormField {
  return fieldRegistry[type].create();
}
