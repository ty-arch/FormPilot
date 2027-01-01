import { useCallback, useMemo, useState } from 'react';
import EditorHeader from './EditorHeader';
import ComponentPanel from './ComponentPanel';
import EditorCanvas from './EditorCanvas';
import PropertyPanel from './PropertyPanel';
import './index.css';
import type { FormField, FormSchema } from '../../types/form';
import type { FieldUpdate } from '../../types/editor';
import DraftStatus from './DraftStatus';
import useFormEditor from '../../hooks/useFormEditor';
import FormRenderer from '../FormRenderer';
import type { MoveDirection } from '../../consts';
import getSubmitValues from '../../utils/getSubmitValues';
import validateForm from '../../utils/validateForm';
import { loadDraft, schemaKey } from '../../utils/loadDraft';
import type { EditorState } from '../../types/editor';

interface FormEditorProps {
  initialSchema: FormSchema;
}

export default function FormEditor({ initialSchema }: FormEditorProps) {
  return <DraftGate key={initialSchema.id} initialSchema={initialSchema} />;
}

// 只有读取成功后才挂载写入逻辑，所有自动保存和离开补写都受同一处保护。
function DraftGate({ initialSchema }: FormEditorProps) {
  const [draft, setDraft] = useState(() => loadDraft(initialSchema));
  const [notice, setNotice] = useState('');
  const [confirming, setConfirming] = useState(false);
  if (draft.status === 'ready') {
    return (
      <Editor
        initial={{
          schema: draft.schema,
          confirmedVersion: draft.confirmedVersion,
          dirty: draft.dirty,
          formValues: draft.formValues,
          selectedFieldId: '',
          errors: {},
        }}
      />
    );
  }
  function retry() {
    setConfirming(false);
    setNotice('');
    setDraft(loadDraft(initialSchema));
  }
  function reset(restoreOld = false) {
    if (draft.status !== 'corrupted') return;
    try {
      if (localStorage.getItem(draft.key) !== draft.raw) {
        setConfirming(false);
        setNotice('草稿已变化。请重新读取，以免覆盖其他页面的修改。');
        return;
      }
      if (restoreOld) {
        const old = loadDraft(initialSchema, true);
        if (old.status !== 'ready' || !old.dirty) {
          setNotice('没有可用的旧版草稿，损坏的原文仍然保留。');
          return;
        }
        localStorage.setItem(
          draft.key,
          JSON.stringify({ schema: old.schema, confirmedVersion: 0, dirty: true }),
        );
      } else if (draft.label === '填写数据') {
        localStorage.setItem(draft.key, '{}');
      } else {
        const key = schemaKey(initialSchema.id);
        if (draft.key !== key && localStorage.getItem(key) !== null) {
          setNotice('已有新配置，请重新读取。');
          return;
        }
        localStorage.setItem(
          key,
          JSON.stringify({ schema: initialSchema, confirmedVersion: 0, dirty: false }),
        );
      }
    } catch {
      setNotice('重置失败，请检查浏览器存储权限和剩余空间。');
      return;
    }
    retry();
  }
  function download() {
    if (draft.status !== 'corrupted') return;
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([draft.raw], { type: 'text/plain;charset=utf-8' }));
    link.download = `${initialSchema.id}-${draft.label}-原文.txt`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  return (
    <main className="editor draft-recovery">
      <section>
        <strong>FormPilot · 草稿恢复</strong>
        <h1>已暂停自动保存</h1>
        {draft.status === 'unavailable' ? (
          <p role="alert">无法读取本地存储，请检查浏览器权限后重试。</p>
        ) : (
          <>
            <p role="alert">{draft.label}格式异常。原文仍保留在浏览器中，建议先导出备份。</p>
            <button onClick={download}>导出原文</button>
            {confirming ? (
              <div>
                <p>
                  确定要覆盖这份{draft.label}吗？
                  {draft.label !== '填写数据'
                    ? '将恢复初始配置，原填写数据可能无法匹配。'
                    : '将清空填写数据，保留表单配置。'}
                  此操作无法撤销。
                </p>
                {draft.key === schemaKey(initialSchema.id) && (
                  <button onClick={() => reset(true)}>用旧版草稿恢复配置</button>
                )}
                <button onClick={() => setConfirming(false)}>取消</button>
                <button className="danger" onClick={() => reset()}>
                  确认重置
                </button>
              </div>
            ) : (
              <button className="danger" onClick={() => setConfirming(true)}>
                重置{draft.label}
              </button>
            )}
          </>
        )}
        <button onClick={retry}>重新读取</button>
        {notice && <p role="alert">{notice}</p>}
      </section>
    </main>
  );
}

function Editor({ initial }: { initial: EditorState }) {
  const { state, dispatch, flush, saveFailed } = useFormEditor(initial);
  const { schema, formValues, selectedFieldId, errors } = state;
  const [passed, setPassed] = useState(false);
  const [isPreview, setIsPreview] = useState(false);

  const selectedField = useMemo(() => {
    return schema.fields.find((field) => field.id === selectedFieldId);
  }, [selectedFieldId, schema.fields]);

  const handleChangePreview = () => {
    flush();
    dispatch({ type: 'CLEAR_ERRORS' });
    setPassed(false);
    setIsPreview(!isPreview);
  };

  const handleSubmit = () => {
    const submitValues = getSubmitValues(schema.fields, formValues);
    const result = validateForm(schema.fields, submitValues);
    dispatch({ type: 'SET_ERRORS', errors: result });
    setPassed(!Object.keys(result).length);
  };

  const handleFormChange = useCallback(
    (fieldId: string, value: string) => {
      setPassed(false);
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
      <EditorHeader
        title={schema.title}
        isPreview={isPreview}
        onChangePreview={handleChangePreview}
      />
      <DraftStatus state={state} dispatch={dispatch} saveFailed={saveFailed} flush={flush} />
      {passed && (
        <p role="status" style={{ textAlign: 'center' }}>
          预览校验通过，未提交数据。
        </p>
      )}
      <main className={isPreview ? 'editor-preview' : 'editor-grid'}>
        {!isPreview && <ComponentPanel onAddFormField={handleAddFormField} />}
        {isPreview ? (
          <FormRenderer
            errors={errors}
            onSubmit={handleSubmit}
            schema={schema}
            formValues={formValues}
            onFormChange={handleFormChange}
            onReset={() => {
              setPassed(false);
              dispatch({ type: 'RESET_FORM' });
            }}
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
