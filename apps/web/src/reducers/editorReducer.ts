import { readChoices, writeChoices } from '@formpilot/shared';
import type { Draft } from '@formpilot/shared';
import type { EditorAction, EditorState, FieldUpdate, LocalEditAction } from '../types/editor';
import type { FormField } from '../types/form';
import { assertNever } from '../utils/assertNever.ts';
import validateForm from '../utils/validateForm.ts';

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
    case 'textarea':
      return field.type === 'textarea' ? { ...field, ...update.patch } : field;
    case 'number':
      return field.type === 'number' ? { ...field, ...update.patch } : field;
    case 'input':
      return field.type === 'input' ? { ...field, ...update.patch } : field;
    case 'date':
      return field.type === 'date' ? { ...field, ...update.patch } : field;
    case 'radio':
    case 'checkbox':
    case 'select':
      if (
        field.type !== update.fieldType ||
        ('options' in update.patch && !update.patch.options?.length)
      ) {
        return field;
      }
      return { ...field, ...update.patch };
    default:
      return assertNever(update);
  }
}

function retainValue(field: FormField, value: string) {
  if (!value || !field.options) return value;
  const allowed = new Set(field.options.map((o) => o.value));
  if (field.type === 'checkbox')
    return writeChoices((readChoices(value) ?? []).filter((v) => allowed.has(v))) || undefined;
  return allowed.has(value) ? value : undefined;
}
// 调用方已确认采用远程配置。保留仍适用的本地填写值，清除旧规则产生的错误。
function applyRemoteDraft(state: EditorState, draft: Draft): EditorState {
  const { schema, version } = draft;
  if (schema.id !== state.schema.id) return state;

  const previousTypes = new Map(state.schema.fields.map((field) => [field.id, field.type]));
  const fields = new Map(schema.fields.map((field) => [field.id, field]));
  const entries = Object.entries(state.formValues);
  const retained: Record<string, string> = Object.create(null);
  for (const [id, value] of entries) {
    const field = fields.get(id);
    if (!field || previousTypes.get(id) !== field.type) continue;
    const next = retainValue(field, value);
    if (next !== undefined) retained[id] = next;
  }
  return {
    ...state,
    schema,
    confirmedVersion: version,
    dirty: false,
    selectedFieldId: fields.has(state.selectedFieldId) ? state.selectedFieldId : '',
    formValues: entries.every(([id, v]) => retained[id] === v) ? state.formValues : { ...retained },
    errors: {},
  };
}

export function editorReducer(state: EditorState, action: EditorAction): EditorState {
  switch (action.type) {
    case 'CONFIRM_LOCAL_DRAFT':
      // 用户明确选定本地内容后，仍需按刚读取的远程版本做条件写入。
      return { ...state, confirmedVersion: action.version, dirty: true };
    case 'APPLY_REMOTE_DRAFT':
      if (!action.confirmed && action.draft.version < state.confirmedVersion) return state;
      return applyRemoteDraft(state, action.draft);
    case 'SAVE_SUCCESS':
      if (
        action.submittedSchema.id !== state.schema.id ||
        action.version <= state.confirmedVersion
      ) {
        return state;
      }
      // 保存期间可能继续编辑，只确认发出请求时的那份快照。
      return {
        ...state,
        confirmedVersion: action.version,
        dirty: state.schema !== action.submittedSchema,
      };
    default: {
      const next = editReducer(state, action);
      return next.schema === state.schema || next.dirty ? next : { ...next, dirty: true };
    }
  }
}

function editReducer(state: EditorState, action: LocalEditAction): EditorState {
  const { schema, formValues, errors, selectedFieldId } = state;
  const { fields } = schema;

  switch (action.type) {
    case 'MOVE_FIELD': {
      const index = fields.findIndex((field) => field.id === action.fieldId);
      const target = index + (action.direction === 'up' ? -1 : 1);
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
      let nextValues = formValues;
      if ('options' in action.patch && Object.hasOwn(formValues, fieldId)) {
        const value = retainValue(nextField, formValues[fieldId]);
        if (value !== formValues[fieldId])
          nextValues =
            value === undefined
              ? withoutField(formValues, fieldId)
              : { ...formValues, [fieldId]: value };
      }
      return {
        ...state,
        schema: { ...schema, fields: nextFields },
        formValues: nextValues,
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
