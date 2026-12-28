import { useCallback, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react';
import type { EditorState } from '../types/editor';
import type { LocalDraft } from '../utils/loadDraft';
import type { FormValues } from '../types/form';
import { editorReducer } from '../reducers/editorReducer';
import { schemaKey, valuesKey } from '../utils/loadDraft';

// 每份草稿单独计时。只在提交后记录最新值，避免将被丢弃的渲染写到本地。
function useDraftWriter(key: string, value: LocalDraft | FormValues, confirmedVersion?: number) {
  const pending = useRef<{ key: string; value: typeof value } | null>(null);
  const previous = useRef<typeof value | null>(null);
  const previousVersion = useRef(confirmedVersion);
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
    // 首次只补缺失的缓存，避免把已有草稿用初始化回退值覆盖。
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
    // 版本确认时立即写本次提交的完整本地草稿，保留请求期间的编辑。
    if (previousVersion.current !== confirmedVersion) {
      previousVersion.current = confirmedVersion;
      flush();
      return;
    }
    const timer = window.setTimeout(flush, 500);
    return () => window.clearTimeout(timer);
  }, [key, value, confirmedVersion, flush]);
  return { flush, failed };
}

export default function useFormEditor(initial: EditorState) {
  const [state, dispatch] = useReducer(editorReducer, initial);
  const { schema, dirty, confirmedVersion } = state;
  const localDraft = useMemo(
    () => ({ schema, dirty, confirmedVersion }),
    [schema, dirty, confirmedVersion],
  );
  const { flush: saveSchema, failed: schemaFailed } = useDraftWriter(
    schemaKey(initial.schema.id),
    localDraft,
    confirmedVersion,
  );
  const { flush: saveValues, failed: valuesFailed } = useDraftWriter(
    valuesKey(initial.schema.id),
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
