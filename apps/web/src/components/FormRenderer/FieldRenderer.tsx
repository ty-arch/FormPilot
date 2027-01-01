import AdditionalField from './AdditionalField';
import { useId } from 'react';
import type { FormField } from '../../types/form';
import { assertNever } from '../../utils/assertNever';
import { getDateRangeError } from '../../utils/validateForm';
import DateField from './DateField';
import InputField from './InputField';
import SelectField from './SelectField';

interface FieldRendererProps {
  error?: string;
  field: FormField;
  formValue: string;
  onChange: (key: string, val: string) => void;
}

export default function FieldRenderer({ field, error, ...props }: FieldRendererProps) {
  const errorId = useId();
  // 调整日期范围时保留原值，画布和预览都及时提示越界。
  const dateError = field.type === 'date' ? getDateRangeError(field, props.formValue) : undefined;
  const message = error ?? dateError;
  const other = { ...props, errorId: message ? errorId : undefined };
  const render = () => {
    switch (field.type) {
      case 'number':
      case 'textarea':
      case 'radio':
      case 'checkbox':
        return <AdditionalField field={field} {...other} />;
      case 'input':
        return <InputField field={field} {...other} />;
      case 'select':
        return <SelectField field={field} {...other} />;
      case 'date':
        return <DateField field={field} {...other} />;
      default:
        assertNever(field);
    }
  };
  return (
    <div>
      {render()}
      {message && (
        <p id={errorId} className="schema-form__error" role="alert">
          {message}
        </p>
      )}
    </div>
  );
}
