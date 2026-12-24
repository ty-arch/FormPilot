import { MoveDirection } from '../consts';
import type { EditorAction, EditorState, FieldUpdate } from '../types/editor';
import type { FormField } from '../types/form';
import { assertNever } from '../utils/assertNever';
import validateForm from '../utils/validateForm';

// 没有对应记录时保留引用，避免触发无关的渲染和持久化。
function withoutField(record: Record<string, string>, fieldId: string) {
  if (!Object.hasOwn(record, fieldId)) return record;
  const next = { ...record };
  delete next[fieldId];
  return next;
}

function applyPatch(field: FormField, update: FieldUpdate): FormField {
  const { patch } = update;
  if ('id' in patch || 'type' in patch) return field;
  if (Object.entries(patch).every(([key, value]) => Object.is(Reflect.get(field, key), value))) {
    return field;
  }
  switch (update.fieldType) {
    case 'input':
      return field.type === 'input' ? { ...field, ...update.patch } : field;
    case 'date':
      return field.type === 'date' ? { ...field, ...update.patch } : field;
    case 'select':
      if (field.type !== 'select' || ('options' in update.patch && !update.patch.options?.length)) {
        return field;
      }
      return { ...field, ...update.patch };
    default:
      return assertNever(update);
  }
}

export function editorReducer(state: EditorState, action: EditorAction): EditorState {
  const { schema, formValues, errors, selectedFieldId } = state;
  const { fields } = schema;

  switch (action.type) {
    case 'MOVE_FIELD': {
      const index = fields.findIndex((field) => field.id === action.fieldId);
      const target = index + (action.direction === MoveDirection.up ? -1 : 1);
      if (index < 0 || target < 0 || target >= fields.length) return state;
      const nextFields = [...fields];
      [nextFields[index], nextFields[target]] = [nextFields[target], nextFields[index]];
      return { ...state, schema: { ...schema, fields: nextFields } };
    }
    case 'UPDATE_FIELD': {
      const { fieldId } = action;
      const index = fields.findIndex((field) => field.id === fieldId);
      if (index < 0) return state;
      const nextField = applyPatch(fields[index], action);
      if (nextField === fields[index]) return state;
      const nextFields = [...fields];
      nextFields[index] = nextField;
      const lostOption =
        nextField.type === 'select' &&
        'options' in action.patch &&
        formValues[fieldId] &&
        !nextField.options.some((option) => option.value === formValues[fieldId]);
      return {
        ...state,
        schema: { ...schema, fields: nextFields },
        formValues: lostOption ? withoutField(formValues, fieldId) : formValues,
        errors: withoutField(errors, fieldId),
      };
    }
    case 'SET_ERRORS':
      return errors === action.errors ? state : { ...state, errors: action.errors };
    case 'CLEAR_ERRORS':
      return Object.keys(errors).length ? { ...state, errors: {} } : state;
    case 'RESET_FORM':
      return { ...state, formValues: {}, errors: {} };
    case 'ADD_FIELD': {
      const { field } = action;
      if (!field.id.trim() || fields.some((item) => item.id === field.id)) return state;
      return {
        ...state,
        schema: { ...schema, fields: [...fields, field] },
        selectedFieldId: field.id,
      };
    }
    case 'DELETE_FIELD': {
      const { fieldId } = action;
      const nextFields = fields.filter((field) => field.id !== fieldId);
      if (nextFields.length === fields.length) return state;
      return {
        ...state,
        schema: { ...schema, fields: nextFields },
        selectedFieldId: selectedFieldId === fieldId ? '' : selectedFieldId,
        formValues: withoutField(formValues, fieldId),
        errors: withoutField(errors, fieldId),
      };
    }
    case 'SELECT_FIELD': {
      const { fieldId } = action;
      if (fieldId === selectedFieldId) return state;
      if (fieldId !== '' && !fields.some((field) => field.id === fieldId)) return state;
      return { ...state, selectedFieldId: fieldId };
    }
    case 'CHANGE_FIELD_VALUE': {
      const { fieldId, value } = action;
      const field = fields.find((item) => item.id === fieldId);
      if (!field || field.disabled || formValues[fieldId] === value) return state;

      const nextValues = { ...formValues, [fieldId]: value };
      // 沿用预览页的交互，首次提交前不主动报错，已有错误随输入重新校验。
      if (!Object.hasOwn(errors, fieldId)) return { ...state, formValues: nextValues };

      const result = validateForm([field], nextValues);
      if (result[fieldId] === errors[fieldId]) return { ...state, formValues: nextValues };
      const nextErrors = Object.hasOwn(result, fieldId)
        ? { ...errors, ...result }
        : withoutField(errors, fieldId);
      return { ...state, formValues: nextValues, errors: nextErrors };
    }
    default:
      return assertNever(action);
  }
}
