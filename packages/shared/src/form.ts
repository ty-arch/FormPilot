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
