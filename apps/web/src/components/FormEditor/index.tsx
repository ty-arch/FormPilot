import { useCallback, useMemo, useState } from 'react';
import EditorHeader from './EditorHeader';
import ComponentPanel from './ComponentPanel';
import EditorCanvas from './EditorCanvas';
import PropertyPanel from './PropertyPanel';
import './index.css';
import type {
  ChangeBaseProperty,
  ChangeOtherProperty,
  FormErrors,
  FormField,
  FormSchema,
  FormValues,
} from '../../types/form';
import useLocalStorage from '../../hooks/useLocalStorage';
import FormRenderer from '../FormRenderer';
import { MoveDirection } from '../../consts';
import getSubmitValues from '../../utils/getSubmitValues';
import validateForm from '../../utils/validateForm';
import { readLegacyDraft } from '../../utils/readLegacyDraft';

interface FormEditorProps {
  initialSchema: FormSchema;
}

export default function FormEditor({ initialSchema }: FormEditorProps) {
  const [legacy] = useState(() => readLegacyDraft(initialSchema));
  const [schema, setSchema] = useLocalStorage(
    `formpilot:schema:${initialSchema.id}:v2`,
    legacy.schema,
  );
  const [formValues, setFormValues] = useLocalStorage<FormValues>(
    `formpilot:values:userId:${schema.id}:v2`,
    legacy.values,
  );
  const [isPreview, setIsPreview] = useState(false);
  const [selectedFieldId, setSelectedFieldId] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});

  const selectedField = useMemo(() => {
    return schema.fields.find((field) => field.id === selectedFieldId);
  }, [selectedFieldId, schema.fields]);

  const handleChangePreview = () => {
    setErrors({});
    setIsPreview(!isPreview);
  };

  const handleSubmit = () => {
    const submitValues = getSubmitValues(schema.fields, formValues);
    const result = validateForm(schema.fields, submitValues);
    setErrors(result);
    if (Object.keys(result).length > 0) {
      return;
    }
    console.log(submitValues);
  };

  const handleFormChange = useCallback(
    (key: string, val: string) => {
      setFormValues((prev) => ({ ...prev, [key]: val }));
    },
    [setFormValues],
  );

  const handlePreviewFormChange = useCallback(
    (key: string, val: string) => {
      setFormValues((prev) => ({ ...prev, [key]: val }));
      if (Object.hasOwn(errors, key)) {
        const field = schema.fields.find((item) => item.id === key);
        if (!field) return;
        const result = validateForm([field], { [key]: val });
        setErrors((prev) => {
          const next = { ...prev };
          delete next[key];
          return { ...next, ...result };
        });
      }
    },
    [setFormValues, schema.fields, errors],
  );

  const handleReset = useCallback(() => {
    setErrors({});
    setFormValues({});
  }, [setFormValues]);

  const handleSelect = useCallback((id: string) => {
    setSelectedFieldId(id);
  }, []);

  const handleDeleteField = useCallback(
    (fieldId: string) => {
      setSelectedFieldId((prev) => (prev === fieldId ? '' : prev));
      setSchema((prev) => {
        return {
          ...prev,
          fields: prev.fields.filter((field) => field.id !== fieldId),
        };
      });
      setFormValues((prev) => {
        const nextValues = { ...prev };
        delete nextValues[fieldId];
        return nextValues;
      });
    },
    [setSchema, setFormValues, setSelectedFieldId],
  );

  const handleChangeProperty: ChangeBaseProperty = useCallback(
    (key, val) => {
      setSchema((prev) => {
        return {
          ...prev,
          fields: prev.fields.map((field) =>
            field.id === selectedFieldId
              ? {
                  ...field,
                  [key]: val,
                }
              : field,
          ),
        };
      });
    },
    [selectedFieldId, setSchema],
  );

  const handleChangeOtherProperty: ChangeOtherProperty = useCallback(
    (key, val) => {
      if (key === 'options' && selectedField?.type === 'select' && Array.isArray(val)) {
        if (!val.length) return;
        const id = selectedField.id;
        if (formValues[id] && !val.some((option) => option.value === formValues[id])) {
          setFormValues((prev) => {
            const next = { ...prev };
            delete next[id];
            return next;
          });
        }
      }
      setSchema((prev) => ({
        ...prev,
        fields: prev.fields.map((field) =>
          field.id === selectedFieldId ? { ...field, [key]: val } : field,
        ),
      }));
    },
    [selectedField, selectedFieldId, formValues, setFormValues, setSchema],
  );

  const handleAddFormField = useCallback(
    (newField: FormField) => {
      setSchema((prev) => ({
        ...prev,
        fields: [...prev.fields, newField],
      }));
      setSelectedFieldId(newField.id);
    },
    [setSchema, setSelectedFieldId],
  );

  const handleMoveField = useCallback(
    (id: string, moveDirection: MoveDirection) => {
      setSchema((prev) => {
        const nextFields = [...prev.fields];
        const index = nextFields.findIndex(({ id: fieldId }) => fieldId === id);
        if (index === -1) {
          return prev;
        }
        let targetIndex = 0;
        switch (moveDirection) {
          case MoveDirection.up:
            if (index === 0) {
              return prev;
            }
            targetIndex = index - 1;
            break;
          case MoveDirection.down:
            if (index === nextFields.length - 1) {
              return prev;
            }
            targetIndex = index + 1;
            break;
          default:
            return prev;
        }
        const temp = nextFields[index];
        nextFields[index] = nextFields[targetIndex];
        nextFields[targetIndex] = temp;
        return {
          ...prev,
          fields: nextFields,
        };
      });
    },
    [setSchema],
  );

  return (
    <div className="editor">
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
            onFormChange={handlePreviewFormChange}
            onReset={handleReset}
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
            onChangeProperty={handleChangeProperty}
            onChangeOtherProperty={handleChangeOtherProperty}
            onDeleteField={handleDeleteField}
          />
        )}
      </main>
    </div>
  );
}
