import type { ChangeBaseProperty, ChangeOtherProperty, FormField } from '../../types/form';
import { assertNever } from '../../utils/assertNever';
import DateProperty from './DateProperty';
import InputProperty from './InputProperty';
import SelectProperty from './SelectProperty';

interface PropertyPanelProps {
  selectedFieldId: string;
  onDeleteField: (id: string) => void;
  onChangeProperty: ChangeBaseProperty;
  onChangeOtherProperty: ChangeOtherProperty;
  selectedField?: FormField;
}

export default function PropertyPanel({
  selectedFieldId,
  onDeleteField,
  onChangeProperty,
  onChangeOtherProperty,
  selectedField,
}: PropertyPanelProps) {
  const renderOtherProperty = () => {
    if (selectedField) {
      switch (selectedField.type) {
        case 'input':
          return <InputProperty {...selectedField} onChange={onChangeOtherProperty} />;
        case 'date':
          return (
            <DateProperty
              key={selectedField.id}
              min={selectedField.min}
              max={selectedField.max}
              onChange={onChangeOtherProperty}
            />
          );
        case 'select':
          return (
            <SelectProperty
              key={selectedField.id}
              options={selectedField.options}
              placeholder={selectedField.placeholder}
              onChange={onChangeOtherProperty}
            />
          );
        default:
          assertNever(selectedField);
      }
    }
  };
  return (
    <aside className="editor-panel properties">
      <h2>字段属性</h2>
      {selectedFieldId && selectedField ? (
        <>
          <p>
            字段类型 <code>{selectedField.type}</code>
          </p>
          <label htmlFor="editor-label">字段名称</label>
          <input
            id="editor-label"
            value={selectedField.label}
            onChange={(e) => onChangeProperty('label', e.currentTarget.value)}
          />
          <label className="property-check">
            是否必填
            <input
              id="editor-required"
              type="checkbox"
              checked={selectedField.required}
              onChange={(e) => onChangeProperty('required', e.currentTarget.checked)}
            />
          </label>
          <label className="property-check">
            是否禁用
            <input
              id="editor-disabled"
              type="checkbox"
              checked={selectedField.disabled ?? false}
              onChange={(e) => onChangeProperty('disabled', e.currentTarget.checked)}
            />
          </label>
          {renderOtherProperty()}
          <button type="button" onClick={() => onDeleteField(selectedFieldId)}>
            删除字段
          </button>
        </>
      ) : (
        <p>选中画布中的字段后，在这里修改属性。</p>
      )}
    </aside>
  );
}
