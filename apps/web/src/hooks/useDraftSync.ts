import { useCallback, useEffect, useEffectEvent, useRef, useState, type Dispatch } from 'react';

import { FormSchema, type Draft } from '@formpilot/shared';
import type { EditorAction, EditorState } from '../types/editor';
import { getDraft, saveDraft } from '../api/draft';

import type { RequestError } from '../utils/request';

export type SyncStatus =
  | { type: 'loading' }
  | { type: 'ready' }
  | { type: 'saving' }
  | { type: 'offline' }
  | { type: 'not-found' }
  | { type: 'conflict'; remote: Draft }
  | { type: 'error'; message: string };

function failure(error: RequestError): SyncStatus {
  if (error.type === 'NETWORK_ERROR') return { type: 'offline' };
  if (error.type === 'HTTP_ERROR' && error.code === 'DRAFT_NOT_FOUND') return { type: 'not-found' };
  return { type: 'error', message: error.message };
}

export default function useDraftSync(state: EditorState, dispatch: Dispatch<EditorAction>) {
  const [syncStatus, setSyncStatus] = useState<SyncStatus>({ type: 'loading' });
  const [retryCount, setRetryCount] = useState(0);
  // 只保留本次会话中结果不确定的提交；刷新后无法核实时交给用户确认。
  const uncertain = useRef<{ schema: FormSchema; version: number } | null>(null);
  const saving = useRef<AbortController | null>(null);
  const { schema, dirty, confirmedVersion } = state;
  const id = schema.id;

  const retry = useCallback(() => {
    if (saving.current) return;
    setSyncStatus({ type: 'loading' });
    setRetryCount((prev) => prev + 1);
  }, []);

  const handleRemoteDraft = useEffectEvent((remote: Draft) => {
    if (remote.schema.id !== state.schema.id) {
      setSyncStatus({ type: 'error', message: '远程草稿 ID 不匹配' });
      return;
    }
    const pending = uncertain.current;
    uncertain.current = null;
    if (
      pending &&
      pending.version === state.confirmedVersion &&
      remote.version === pending.version + 1
    ) {
      // 使用与服务端相同的 Schema 规范化字段，再比较整个配置（包括字段顺序）。
      const parsed = FormSchema.safeParse(pending.schema);
      if (parsed.success && JSON.stringify(parsed.data) === JSON.stringify(remote.schema)) {
        dispatch({
          type: 'SAVE_SUCCESS',
          version: remote.version,
          submittedSchema: pending.schema,
        });
        setSyncStatus({ type: 'ready' });
        return;
      }
    }
    if (remote.version !== state.confirmedVersion) {
      if (state.dirty || remote.version < state.confirmedVersion) {
        setSyncStatus({ type: 'conflict', remote });
        return;
      }
      dispatch({ type: 'APPLY_REMOTE_DRAFT', draft: remote });
    }
    setSyncStatus({ type: 'ready' });
  });

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const result = await getDraft(id, controller.signal);
        if (controller.signal.aborted) return;
        if (result.success) handleRemoteDraft(result.data.data);
        else setSyncStatus(failure(result.error));
      } catch {
        if (!controller.signal.aborted) setSyncStatus({ type: 'error', message: '读取草稿失败' });
      }
    }
    void load();
    return () => controller.abort();
  }, [id, retryCount]);

  // 只有离开当前表单才终止 PUT，输入和 saving 状态变化只撤销防抖计时。
  useEffect(
    () => () => {
      uncertain.current = null;
      saving.current?.abort();
      saving.current = null;
    },
    [id],
  );

  useEffect(() => {
    if (!dirty || syncStatus.type !== 'ready') return;

    const timer = window.setTimeout(async () => {
      if (saving.current) return;
      const controller = new AbortController();
      saving.current = controller;
      uncertain.current = { schema, version: confirmedVersion };
      setSyncStatus({ type: 'saving' });
      try {
        const result = await saveDraft(
          id,
          { schema, version: confirmedVersion },
          controller.signal,
        );
        if (controller.signal.aborted) return;
        if (result.success) {
          const remote = result.data.data;
          if (remote.schema.id !== id || remote.version !== confirmedVersion + 1) {
            setSyncStatus({ type: 'error', message: '保存响应与提交的草稿不匹配' });
            return;
          }
          uncertain.current = null;
          dispatch({ type: 'SAVE_SUCCESS', version: remote.version, submittedSchema: schema });
          setSyncStatus({ type: 'ready' });
        } else if (
          result.error.type === 'HTTP_ERROR' &&
          result.error.code === 'DRAFT_VERSION_CONFLICT'
        ) {
          uncertain.current = null;
          // 不盲目重发，先读取最新版本。
          setSyncStatus({ type: 'loading' });
          setRetryCount((prev) => prev + 1);
        } else {
          if (result.error.type === 'HTTP_ERROR') uncertain.current = null;
          setSyncStatus(failure(result.error));
        }
      } catch {
        if (!controller.signal.aborted) setSyncStatus({ type: 'error', message: '保存草稿失败' });
      } finally {
        if (saving.current === controller) saving.current = null;
      }
    }, 500);
    return () => window.clearTimeout(timer);
  }, [id, schema, dirty, confirmedVersion, syncStatus.type, dispatch]);

  function keepLocal() {
    if (syncStatus.type !== 'conflict' && syncStatus.type !== 'not-found') return;
    const version = syncStatus.type === 'conflict' ? syncStatus.remote.version : 0;
    dispatch({ type: 'CONFIRM_LOCAL_DRAFT', version });
    setSyncStatus({ type: 'ready' });
  }

  function acceptRemote() {
    if (syncStatus.type !== 'conflict') return;
    dispatch({ type: 'APPLY_REMOTE_DRAFT', draft: syncStatus.remote, confirmed: true });
    setSyncStatus({ type: 'ready' });
  }

  return { syncStatus, retry, keepLocal, acceptRemote };
}
