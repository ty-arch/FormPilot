import { z } from 'zod';

type ReadonlyKeys<T, K extends keyof T> = Omit<T, K> & Readonly<Pick<T, K>>;

export const BaseFieldSchema = z.object({
  id: z.string().trim().min(1).readonly(),
  label: z.string(),
  required: z.boolean(),
  disabled: z.boolean().optional(),
});

export type BaseField = ReadonlyKeys<z.infer<typeof BaseFieldSchema>, 'id'>;

// 只定义输入框特有的配置，公共字段在组合完整规则时再加入。
export const InputFieldSchema = z.object({
  type: z.literal('input'),
  placeholder: z.string().optional(),
  maxLength: z.number().optional(),
  options: z.never().optional(),
  max: z.never().optional(),
  min: z.never().optional(),
});

export type InputField = z.infer<typeof InputFieldSchema>;

export const SelectOptionSchema = z.object({
  label: z.string(),
  value: z.string().trim().min(1).readonly(),
});

export type SelectOption = ReadonlyKeys<z.infer<typeof SelectOptionSchema>, 'value'>;

export const SelectFieldSchema = z
  .object({
    type: z.literal('select'),
    options: z.array(SelectOptionSchema).min(1),
    placeholder: z.string().optional(),
    maxLength: z.never().optional(),
    max: z.never().optional(),
    min: z.never().optional(),
  })
  .superRefine(({ options }, ctx) => {
    const set = new Set<string>();
    for (let i = 0; i <= options.length - 1; i++) {
      const { value } = options[i];
      if (set.has(value)) {
        ctx.addIssue({
          code: 'custom',
          message: `options 中 ${value} 重复出现`,
          path: ['options', i, 'value'],
        });
      }
      set.add(value);
    }
  });

type SelectFieldRaw = z.infer<typeof SelectFieldSchema>;

export type SelectField = Omit<SelectFieldRaw, 'options'> & {
  options: SelectOption[];
};

export const DateFieldSchema = z
  .object({
    type: z.literal('date'),
    max: z.iso.date().optional(),
    min: z.iso.date().optional(),
    placeholder: z.never().optional(),
    maxLength: z.never().optional(),
    options: z.never().optional(),
  })
  .refine(({ min, max }) => !min || !max || min <= max, {
    error: '最大日期不能早于最小日期',
    path: ['max'],
  });

export type DateField = z.infer<typeof DateFieldSchema>;

export type FormField = BaseField & (InputField | SelectField | DateField);

export const FormFieldSchema = z.discriminatedUnion('type', [
  InputFieldSchema.safeExtend(BaseFieldSchema.shape),
  SelectFieldSchema.safeExtend(BaseFieldSchema.shape),
  DateFieldSchema.safeExtend(BaseFieldSchema.shape),
]);

export const FormSchema = z
  .object({
    id: z.string().trim().min(1).readonly(),
    title: z.string().trim().min(1).max(100),
    description: z.string().optional(),
    fields: z.array(FormFieldSchema),
  })
  .superRefine(({ fields }, ctx) => {
    const set = new Set<string>();
    for (let i = 0; i < fields.length; i++) {
      const { id } = fields[i];
      if (set.has(id)) {
        ctx.addIssue({
          code: 'custom',
          message: 'field id 不能重复',
          path: ['fields', i, 'id'],
        });
      }
      set.add(id);
    }
  });

type FormSchemaRaw = z.infer<typeof FormSchema>;

export type FormSchema = ReadonlyKeys<
  Omit<FormSchemaRaw, 'fields'> & {
    fields: FormField[];
  },
  'id'
>;
