import type { FormField, FormValues } from '../types/form';

export default function getSubmitValues(fields: FormField[], formValues: FormValues): FormValues {
  const submitValues: FormValues = {};
  fields.forEach((field) => {
    if (!field.disabled && Object.hasOwn(formValues, field.id)) {
      submitValues[field.id] = formValues[field.id];
    }
  });
  return submitValues;
}
