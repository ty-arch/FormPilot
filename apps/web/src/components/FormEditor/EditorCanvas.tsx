import type { MoveDirection } from '../../consts';
import type { FormField, FormValues } from '../../types/form';
import EditorField from './EditorField';

interface EditorCanvasProps {
  title: string;
  description?: string;
  fields: FormField[];
  formValues: FormValues;
  selectedFieldId: string;
  onSelect: (id: string) => void;
  onFormChange: (key: string, val: string) => void;
  onMove: (id: string, type: MoveDirection) => void;
  onDeleteField: (id: string) => void;
}

export default function EditorCanvas({
  title,
  description,
  fields,
  formValues,
  selectedFieldId,
  onSelect,
  onFormChange,
  onDeleteField,
  onMove,
}: EditorCanvasProps) {
  return (
    <section className="editor-canvas">
      <header>
        <small>表单画布 · {fields.length} 个字段</small>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </header>
      {fields.map((field, index) => (
        <EditorField
          key={field.id}
          field={field}
          value={Object.hasOwn(formValues, field.id) ? formValues[field.id] : ''}
          selected={selectedFieldId === field.id}
          onSelect={onSelect}
          onFormChange={onFormChange}
          canMoveUp={index > 0}
          canMoveDown={index < fields.length - 1}
          onDeleteField={onDeleteField}
          onMove={onMove}
        />
      ))}
      {!fields.length && <p>暂无字段</p>}
    </section>
  );
}
