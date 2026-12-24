import { useCallback, useMemo, useState } from 'react';
import EditorHeader from './EditorHeader';
import ComponentPanel from './ComponentPanel';
import EditorCanvas from './EditorCanvas';
import PropertyPanel from './PropertyPanel';
import './index.css';
import type { FormField, FormSchema } from '../../types/form';
import type { FieldUpdate } from '../../types/editor';
import useFormEditor from '../../hooks/useFormEditor';
import FormRenderer from '../FormRenderer';
import type { MoveDirection } from '../../consts';
import getSubmitValues from '../../utils/getSubmitValues';
import validateForm from '../../utils/validateForm';

interface FormEditorProps {
  initialSchema: FormSchema;
}

export default function FormEditor({ initialSchema }: FormEditorProps) {
  const { state, dispatch, flush, saveFailed } = useFormEditor(initialSchema);
  const { schema, formValues, selectedFieldId, errors } = state;
  const [isPreview, setIsPreview] = useState(false);

  const selectedField = useMemo(() => {
    return schema.fields.find((field) => field.id === selectedFieldId);
  }, [selectedFieldId, schema.fields]);

  const handleChangePreview = () => {
    flush();
    dispatch({ type: 'CLEAR_ERRORS' });
    setIsPreview(!isPreview);
  };

  const handleSubmit = () => {
    const submitValues = getSubmitValues(schema.fields, formValues);
    const result = validateForm(schema.fields, submitValues);
    dispatch({ type: 'SET_ERRORS', errors: result });
    if (!Object.keys(result).length) console.log(submitValues);
  };

  const handleFormChange = useCallback(
    (fieldId: string, value: string) => {
      dispatch({ type: 'CHANGE_FIELD_VALUE', fieldId, value });
    },
    [dispatch],
  );

  const handleSelect = useCallback(
    (fieldId: string) => {
      dispatch({ type: 'SELECT_FIELD', fieldId });
    },
    [dispatch],
  );

  const handleDeleteField = useCallback(
    (fieldId: string) => {
      dispatch({ type: 'DELETE_FIELD', fieldId });
    },
    [dispatch],
  );

  const handleUpdate = useCallback(
    (update: FieldUpdate) => {
      dispatch({ type: 'UPDATE_FIELD', fieldId: selectedFieldId, ...update });
    },
    [dispatch, selectedFieldId],
  );

  const handleAddFormField = useCallback(
    (field: FormField) => {
      dispatch({ type: 'ADD_FIELD', field });
    },
    [dispatch],
  );

  const handleMoveField = useCallback(
    (fieldId: string, direction: MoveDirection) => {
      dispatch({ type: 'MOVE_FIELD', fieldId, direction });
    },
    [dispatch],
  );
  return (
    <div className="editor" onBlur={flush}>
      {saveFailed && (
        <div role="alert">
          草稿未保存，请勿刷新。<button onClick={flush}>重试</button>
        </div>
      )}
      <EditorHeader
        title={schema.title}
        isPreview={isPreview}
        onChangePreview={handleChangePreview}
      />
      <main className={isPreview ? 'editor-preview' : 'editor-grid'}>
        {!isPreview && <ComponentPanel onAddFormField={handleAddFormField} />}
        {isPreview ? (
          <FormRenderer
            errors={errors}
            onSubmit={handleSubmit}
            schema={schema}
            formValues={formValues}
            onFormChange={handleFormChange}
            onReset={() => dispatch({ type: 'RESET_FORM' })}
          />
        ) : (
          <EditorCanvas
            title={schema.title}
            description={schema.description}
            fields={schema.fields}
            formValues={formValues}
            selectedFieldId={selectedFieldId}
            onSelect={handleSelect}
            onFormChange={handleFormChange}
            onDeleteField={handleDeleteField}
            onMove={handleMoveField}
          />
        )}
        {!isPreview && (
          <PropertyPanel
            selectedFieldId={selectedFieldId}
            selectedField={selectedField}
            onUpdate={handleUpdate}

            onDeleteField={handleDeleteField}
          />
        )}
      </main>
    </div>
  );
}
