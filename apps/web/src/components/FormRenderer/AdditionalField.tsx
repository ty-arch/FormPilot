import { readChoices, writeChoices, type FormField } from '@formpilot/shared';
import Required from './Required';
type Props = {
  field: Extract<FormField, { type: 'textarea' | 'number' | 'radio' | 'checkbox' }>;
  formValue: string;
  errorId?: string;
  onChange: (id: string, value: string) => void;
};
export default function AdditionalField({ field, formValue, errorId, onChange }: Props) {
  const label = (
    <>
      {field.label} <Required required={field.required} />
    </>
  );
  const aria = { 'aria-invalid': Boolean(errorId), 'aria-describedby': errorId };
  const change = (value: string) => onChange(field.id, value);
  if (field.type === 'radio' || field.type === 'checkbox') {
    const selected = readChoices(field.type === 'checkbox' ? formValue : '') ?? [];
    return (
      <fieldset className="fp-options" {...aria} disabled={field.disabled}>
        <legend>{label}</legend>
        {field.options.map((option) => (
          <label key={option.value}>
            <input
              type={field.type}
              name={field.id}
              value={option.value}
              checked={
                field.type === 'radio'
                  ? formValue === option.value
                  : selected.includes(option.value)
              }
              onChange={(e) =>
                change(
                  field.type === 'radio'
                    ? option.value
                    : writeChoices(
                        e.target.checked
                          ? [...selected, option.value]
                          : selected.filter((v) => v !== option.value),
                      ),
                )
              }
            />
            {option.label}
          </label>
        ))}
        {field.type === 'radio' && !field.required && formValue && (
          <button type="button" onClick={() => change('')}>
            清除选择
          </button>
        )}
      </fieldset>
    );
  }
  const common = {
    ...aria,
    id: field.id,
    value: formValue,
    placeholder: field.placeholder,
    disabled: field.disabled,
    required: field.required,
  };
  return (
    <div className="schema-form__field">
      <label htmlFor={field.id}>{label}</label>
      {field.type === 'textarea' ? (
        <textarea
          {...common}
          rows={4}
          maxLength={field.maxLength}
          onChange={(e) => change(e.target.value)}
        />
      ) : (
        <input
          {...common}
          type="text"
          inputMode="decimal"
          onChange={(e) => change(e.target.value)}
        />
      )}
    </div>
  );
}
