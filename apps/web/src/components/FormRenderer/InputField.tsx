import type { FieldByType, FormField } from '../../types/form';
import Required from './Required';

interface InputFieldProps {
  errorId?: string;
  field: FieldByType<FormField, 'input'>;
  formValue: string;
  onChange: (key: string, val: string) => void;
}

export default function InputField({ field, onChange, formValue, errorId }: InputFieldProps) {
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onChange(field.id, e.currentTarget.value);
  };
  return (
    <div className="schema-form__field">
      <label htmlFor={field.id}>
        {field.label} <Required required={field.required} />
      </label>
      <input
        id={field.id}
        aria-invalid={Boolean(errorId)}
        aria-describedby={errorId}
        type="text"
        onChange={handleChange}
        value={formValue}
        placeholder={field.placeholder}
        maxLength={field.maxLength}
        disabled={field.disabled}
        required={field.required}
      />
    </div>
  );
}
