import React from 'react';
import type { FieldByType, FormField } from '../../types/form';
import Required from './Required';
interface SelectFieldProps {
  errorId?: string;
  field: FieldByType<FormField, 'select'>;
  formValue: string;
  onChange: (key: string, val: string) => void;
}
export default function SelectField({ field, onChange, formValue, errorId }: SelectFieldProps) {
  const handleChange = (e: React.ChangeEvent<HTMLSelectElement, HTMLSelectElement>) => {
    onChange(field.id, e.currentTarget.value);
  };
  return (
    <div className="schema-form__field">
      <label htmlFor={field.id}>
        {field.label} <Required required={field.required} />
      </label>
      <select
        id={field.id}
        aria-invalid={Boolean(errorId)}
        aria-describedby={errorId}
        value={formValue}
        onChange={handleChange}
        disabled={field.disabled}
        required={field.required}
      >
        <option value="">{field.placeholder ?? '请选择'}</option>
        {field.options.map((option) => {
          return (
            <option value={option.value} key={option.value}>
              {option.label}
            </option>
          );
        })}
      </select>
    </div>
  );
}
