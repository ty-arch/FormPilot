import type { Dispatch } from 'react';
import type { EditorAction, EditorState } from '../../types/editor';
import useDraftSync, { type SyncStatus } from '../../hooks/useDraftSync';

interface Props {
  state: EditorState;
  dispatch: Dispatch<EditorAction>;
  saveFailed: boolean;
  flush: () => void;
}

function describe(status: SyncStatus, state: EditorState) {
  switch (status.type) {
    case 'loading':
      return '正在核对远程版本…';
    case 'ready':
      return state.dirty ? '配置待同步' : `已同步 · 版本 ${state.confirmedVersion}`;
    case 'saving':
      return '正在保存配置…';
    case 'offline':
      return '无法连接服务端，已暂停同步';
    case 'error':
      return status.message;
    case 'not-found':
      return '未找到远程草稿，可继续在本地编辑';
    case 'conflict':
      return `同步已暂停 · 本地基于版本 ${state.confirmedVersion}，远程为版本 ${status.remote.version}`;
  }
}

export default function DraftStatus({ state, dispatch, saveFailed, flush }: Props) {
  const { syncStatus, retry, keepLocal, acceptRemote } = useDraftSync(state, dispatch);
  const canRetry = ['offline', 'error', 'not-found', 'conflict'].includes(syncStatus.type);

  function download() {
    const { schema, confirmedVersion, dirty, formValues } = state;
    const data = JSON.stringify({ schema, confirmedVersion, dirty, formValues }, null, 2);
    const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${schema.id}-本地草稿.json`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <section className="draft-status" aria-label="草稿同步" data-warning={saveFailed || canRetry}>
      <span role="status">{describe(syncStatus, state)}</span>
      {saveFailed && (
        <span role="alert">
          本地保存失败，刷新可能丢失修改。请先导出备份。
          <button onClick={flush}>重试本地保存</button>
        </span>
      )}
      {canRetry && <button onClick={retry}>重新同步</button>}
      {syncStatus.type === 'not-found' && (
        <button
          onClick={() => {
            if (
              window.confirm(
                '确认用当前配置在原表单 ID 下创建远程草稿？仅上传配置，不上传预览填写值。',
              )
            )
              keepLocal();
          }}
        >
          创建远程草稿
        </button>
      )}
      {syncStatus.type === 'conflict' && (
        <>
          <button
            onClick={() => {
              if (window.confirm('用本地配置覆盖当前远程版本？若远程再次发生变化，将暂停同步。'))
                keepLocal();
            }}
          >
            保留本地
          </button>
          <button
            onClick={() => {
              if (
                window.confirm(
                  '将丢弃当前本地配置和失效字段的填写值，建议先导出备份。确定采用远程版本？',
                )
              )
                acceptRemote();
            }}
          >
            采用远程
          </button>
        </>
      )}
      {(saveFailed || canRetry) && <button onClick={download}>导出本地 JSON</button>}
    </section>
  );
}
