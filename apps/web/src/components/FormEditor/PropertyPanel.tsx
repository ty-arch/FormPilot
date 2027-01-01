import NumberProperty from './NumberProperty';
import { memo } from 'react';
import type { FieldUpdate } from '../../types/editor';
import type { ChangeBaseProperty, FormField } from '../../types/form';
import { assertNever } from '../../utils/assertNever';
import DateProperty from './DateProperty';
import InputProperty from './InputProperty';
import SelectProperty from './SelectProperty';

interface PropertyPanelProps {
  selectedFieldId: string;
  onDeleteField: (id: string) => void;
  onUpdate: (update: FieldUpdate) => void;
  selectedField?: FormField;
}

export default memo(function PropertyPanel({
  selectedFieldId,
  onDeleteField,
  onUpdate,
  selectedField,
}: PropertyPanelProps) {
  const onChangeProperty: ChangeBaseProperty = (key, value) => {
    if (selectedField) onUpdate({ fieldType: selectedField.type, patch: { [key]: value } });
  };
  const renderOtherProperty = () => {
    if (selectedField) {
      switch (selectedField.type) {
        case 'number':
          return (
            <NumberProperty
              key={selectedField.id}
              field={selectedField}
              onChange={(patch) => onUpdate({ fieldType: 'number', patch })}
            />
          );
        case 'textarea':
        case 'input':
          return (
            <InputProperty
              {...selectedField}
              onChange={(key, value) =>
                onUpdate({ fieldType: selectedField.type, patch: { [key]: value } })
              }
            />
          );
        case 'date':
          return (
            <DateProperty
              key={selectedField.id}
              min={selectedField.min}
              max={selectedField.max}
              onChange={(key, value) => onUpdate({ fieldType: 'date', patch: { [key]: value } })}
            />
          );
        case 'radio':
        case 'checkbox':
        case 'select':
          return (
            <SelectProperty
              key={selectedField.id}
              dropdown={selectedField.type === 'select'}
              options={selectedField.options}
              placeholder={selectedField.placeholder}
              onChange={(key, value) =>
                onUpdate({ fieldType: selectedField.type, patch: { [key]: value } })
              }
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
});
