import type { BaseField, FormField } from '@formpilot/shared';

export type {
  BaseField,
  DateField,
  FormField,
  FormSchema,
  InputField,
  SelectField,
  SelectOption,
} from '@formpilot/shared';

export type FormValues = Record<string, string>;

export type FieldByType<T, K extends PropertyKey> = T extends { type: K } ? T : never;

export type EditableBaseField = Omit<BaseField, 'id'>;

export type ChangeBaseProperty = <K extends keyof EditableBaseField>(
  key: K,
  val: FormField[K],
) => void;

/** 去掉值类型只能为 undefined 的 key（例如 `?: never` 占位属性） */
type OmitUndefinedValue<T> = {
  [K in keyof T as [T[K]] extends [undefined] ? never : K]: T[K];
};

export type EditableField<K extends FormField['type']> = OmitUndefinedValue<
  Omit<FieldByType<FormField, K>, keyof BaseField | 'type'>
>;

export type ChangeProperty<T extends FormField['type']> = <K extends keyof EditableField<T>>(
  key: K,
  val: EditableField<T>[K],
) => void;

/** 不绑定具体字段类型的属性修改函数，可赋给任意 `ChangeProperty<T>` */
export type ChangeOtherProperty = <T extends FormField['type'], K extends keyof EditableField<T>>(
  key: K,
  val: EditableField<T>[K],
) => void;

export type FormErrors = Record<string, string>;
