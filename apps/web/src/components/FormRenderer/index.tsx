import type { FormErrors, FormSchema, FormValues } from '../../types/form';
import FieldRenderer from './FieldRenderer';
import './index.css';

interface FormRendererProps {
  errors: FormErrors;
  schema: FormSchema;
  onSubmit: () => void;
  formValues: FormValues;
  onFormChange: (key: string, val: string) => void;
  onReset: () => void;
}

export default function FormRenderer({
  errors,
  schema,
  onSubmit,
  formValues,
  onFormChange,
  onReset,
}: FormRendererProps) {
  const handleSubmit = (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    onSubmit();
  };

  const handleChange = (key: string, val: string) => {
    onFormChange(key, val);
  };

  const handleReset = () => {
    onReset();
  };

  return (
    <form className="schema-form" noValidate onSubmit={handleSubmit} onReset={handleReset}>
      <header className="schema-form__header">
        <div className="schema-form__brand">FormPilot</div>
        <h1>{schema.title}</h1>
        {schema.description && <p>{schema.description}</p>}
      </header>
      {schema.fields.map((field) => {
        return (
          <FieldRenderer
            error={Object.hasOwn(errors, field.id) ? errors[field.id] : undefined}
            field={field}
            formValue={formValues[field.id] || ''}
            onChange={handleChange}
            key={field.id}
          />
        );
      })}
      <div className="schema-form__actions">
        <button type="submit">提交</button>
        <button type="reset">重置</button>
      </div>
    </form>
  );
}
