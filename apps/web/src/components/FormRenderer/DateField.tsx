import type { FieldByType, FormField } from '../../types/form';
import Required from './Required';

interface DateFieldProps {
  errorId?: string;
  field: FieldByType<FormField, 'date'>;
  formValue: string;
  onChange: (key: string, val: string) => void;
}

export default function DateField({ field, onChange, formValue, errorId }: DateFieldProps) {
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
        type="date"
        onChange={handleChange}
        value={formValue}
        placeholder={field.placeholder}
        min={field.min}
        max={field.max}
        disabled={field.disabled}
        required={field.required}
      />
    </div>
  );
}
