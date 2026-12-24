import { useCallback, useLayoutEffect, useReducer, useRef, useState } from 'react';
import type { EditorState } from '../types/editor';
import type { FormSchema, FormValues } from '../types/form';
import { editorReducer } from '../reducers/editorReducer';
import { readLegacyDraft } from '../utils/readLegacyDraft';

const schemaKey = (id: string) => `formpilot:schema:${id}:v2`;
const valuesKey = (id: string) => `formpilot:values:userId:${id}:v2`;

function readDraft<T>(key: string, fallback: T, valid: (value: T) => boolean): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    const value = JSON.parse(raw);
    if (valid(value)) return value;
  } catch (error) {
    console.error('读取草稿失败', key, error);
  }
  return fallback;
}

function initEditorState(initial: FormSchema): EditorState {
  const legacy = readLegacyDraft(initial);
  const schema = readDraft(
    schemaKey(initial.id),
    legacy.schema,
    (draft) =>
      draft?.id === initial.id &&
      typeof draft.title === 'string' &&
      Array.isArray(draft.fields) &&
      draft.fields.every(
        (field) =>
          typeof field?.id === 'string' &&
          field.id.trim() &&
          typeof field.label === 'string' &&
          typeof field.required === 'boolean' &&
          (field.type === 'input' ||
            field.type === 'date' ||
            (field.type === 'select' &&
              Array.isArray(field.options) &&
              field.options.length &&
              field.options.every(
                (option) => typeof option?.label === 'string' && typeof option.value === 'string',
              ))),
      ) &&
      new Set(draft.fields.map((field) => field.id)).size === draft.fields.length,
  );
  const formValues = readDraft<FormValues>(
    valuesKey(initial.id),
    legacy.values,
    (values) =>
      values !== null &&
      typeof values === 'object' &&
      !Array.isArray(values) &&
      Object.values(values).every((value) => typeof value === 'string'),
  );
  return { schema, formValues, selectedFieldId: '', errors: {} };
}

// 每份草稿单独计时。只在提交后记录最新值，避免将被丢弃的渲染写到本地。
function useDraftWriter(key: string, value: FormSchema | FormValues) {
  const pending = useRef<{ key: string; value: typeof value } | null>(null);
  const previous = useRef<typeof value | null>(null);
  const [failed, setFailed] = useState(false);
  const flush = useCallback(() => {
    const draft = pending.current;
    if (!draft) return;
    try {
      const start = performance.now();
      localStorage.setItem(draft.key, JSON.stringify(draft.value));
      pending.current = null;
      setFailed(false);
      if (import.meta.env.DEV && draft.key.includes(':perf-')) {
        performance.measure(`保存 · ${draft.key}`, { start });
      }
    } catch (error) {
      console.error('保存草稿失败', draft.key, error);
      setFailed(true);
    }
  }, []);

  useLayoutEffect(() => {
    // 首次只补缺失的 v2 缓存，避免把已有草稿用初始化回退值覆盖。
    if (previous.current === null) {
      previous.current = value;
      try {
        if (localStorage.getItem(key) !== null) return;
      } catch {
        // 存储不可用时走统一的失败提示与重试逻辑。
      }
    } else if (previous.current === value) return;
    previous.current = value;
    pending.current = { key, value };
    const timer = window.setTimeout(flush, 500);
    return () => window.clearTimeout(timer);
  }, [key, value, flush]);
  return { flush, failed };
}

export default function useFormEditor(initialSchema: FormSchema) {
  const [state, dispatch] = useReducer(editorReducer, initialSchema, initEditorState);
  const { flush: saveSchema, failed: schemaFailed } = useDraftWriter(
    schemaKey(initialSchema.id),
    state.schema,
  );
  const { flush: saveValues, failed: valuesFailed } = useDraftWriter(
    valuesKey(initialSchema.id),
    state.formValues,
  );
  const flush = useCallback(() => {
    saveSchema();
    saveValues();
  }, [saveSchema, saveValues]);

  // 和防抖的 cleanup 分开，避免每次输入都写入上一次的值。
  useLayoutEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', handleVisibility);
      flush();
    };
  }, [flush]);

  return { state, dispatch, flush, saveFailed: schemaFailed || valuesFailed };
}
