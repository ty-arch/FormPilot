import type { Draft } from '@formpilot/shared';
import type { MoveDirection } from '../consts';
import type {
  EditableBaseField,
  EditableField,
  FormErrors,
  FormField,
  FormSchema,
  FormValues,
} from './form';

export interface EditorState {
  schema: FormSchema;
  /** 最近确认的服务端版本，0 表示尚未确认。 */
  confirmedVersion: number;
  /** 仅标记未同步的表单配置，不包括预览填写值。 */
  dirty: boolean;
  formValues: FormValues;
  errors: FormErrors;
  /** 空字符串表示未选中字段。 */
  selectedFieldId: string;
}

// 先按字段类型分支，再取可编辑属性，避免给日期字段传 maxLength 等配置。
export type FieldUpdate = {
  [K in FormField['type']]: {
    fieldType: K;
    patch: Partial<EditableBaseField & EditableField<K>> & { id?: never; type?: never };
  };
}[FormField['type']];

export type LocalEditAction =
  | ({ type: 'UPDATE_FIELD'; fieldId: string } & FieldUpdate)
  | { type: 'MOVE_FIELD'; fieldId: string; direction: MoveDirection }
  | { type: 'SET_ERRORS'; errors: FormErrors }
  | { type: 'CLEAR_ERRORS' }
  | { type: 'RESET_FORM' }
  | { type: 'ADD_FIELD'; field: FormField }
  | { type: 'DELETE_FIELD'; fieldId: string }
  | { type: 'SELECT_FIELD'; fieldId: string }
  | { type: 'CHANGE_FIELD_VALUE'; fieldId: string; value: string };

export type EditorAction =
  | LocalEditAction
  | { type: 'CONFIRM_LOCAL_DRAFT'; version: number }
  | { type: 'APPLY_REMOTE_DRAFT'; draft: Draft; confirmed?: boolean }
  | { type: 'SAVE_SUCCESS'; submittedSchema: FormSchema; version: number };
