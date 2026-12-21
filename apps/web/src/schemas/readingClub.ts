import type { FormSchema } from '../types/form';

export const readingClubConfig = {
  id: 'readingClub',
  title: '读书俱乐部',
  description: '读书俱乐部报名表单',
  fields: [
    {
      id: 'name',
      label: '姓名',
      type: 'input',
      required: true,
      placeholder: '请输入姓名',
      maxLength: 30,
    },
    {
      id: 'method',
      label: '参与方式',
      required: true,
      type: 'select',
      options: [
        { label: '线上', value: '5f70524c-ce8e-4a1d-9995-4ee3cebfaf3e' },
        { label: '线下', value: '00329842-189b-46b5-8b32-340f216ef160' },
      ],
    },
    {
      id: 'date',
      label: '参加日期',
      required: false,
      type: 'date',
      min: '2026-12-19',
    },
  ],
} satisfies FormSchema;
