export type BaseField = {
  readonly id: string;
  label: string;
  required: boolean;
  disabled?: boolean;
};

export type InputField = {
  type: 'input';
  placeholder?: string;
  maxLength?: number;
  options?: never;
  max?: never;
  min?: never;
};

export type SelectOption = {
  label: string;
  readonly value: string;
};

export type SelectField = {
  type: 'select';
  options: SelectOption[];
  placeholder?: string;
  maxLength?: never;
  max?: never;
  min?: never;
};

export type DateField = {
  type: 'date';
  max?: string;
  min?: string;
  placeholder?: never;
  maxLength?: never;
  options?: never;
};

export type FormField = BaseField & (InputField | SelectField | DateField);

export type FormSchema = {
  readonly id: string;
  title: string;
  description?: string;
  fields: FormField[];
};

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
