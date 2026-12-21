import { memo } from 'react';
import { MoveDirection } from '../../consts';
import type { FormField } from '../../types/form';
import FieldRenderer from '../FormRenderer/FieldRenderer';

interface EditorFieldProps {
  field: FormField;
  value: string;
  selected: boolean;
  onSelect: (id: string) => void;
  onFormChange: (key: string, val: string) => void;
  onMove: (id: string, type: MoveDirection) => void;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onDeleteField: (id: string) => void;
}

export default memo(function EditorField({
  field,
  value,
  selected,
  onSelect,
  onFormChange,
  onMove,
  canMoveDown,
  canMoveUp,
  onDeleteField,
}: EditorFieldProps) {
  return (
    <div className="editor-field" data-selected={selected}>
      <div
        className="field-content"
        onClick={() => onSelect(field.id)}
        onFocus={() => onSelect(field.id)}
      >
        <FieldRenderer field={field} formValue={value} onChange={onFormChange} />
      </div>
      <div className="field-actions" role="group" aria-label={`${field.label}的操作`}>
        <button
          type="button"
          disabled={!canMoveUp}
          onClick={() => {
            onMove(field.id, MoveDirection.up);
          }}
        >
          上移
        </button>
        <button
          type="button"
          disabled={!canMoveDown}
          onClick={() => {
            onMove(field.id, MoveDirection.down);
          }}
        >
          下移
        </button>
        <button type="button" className="field-delete" onClick={() => onDeleteField(field.id)}>
          删除
        </button>
      </div>
    </div>
  );
});
