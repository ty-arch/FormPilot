import { useState, useEffect, useRef } from 'react';
import { useParams, Link } from 'react-router';
import {
  getSubmitValues,
  validateForm,
  PublishedResponseSchema,
  ReceiptSchema,
  type FormSchema,
} from '@formpilot/shared';
import { readingClubConfig } from '../schemas/readingClub';
import { request } from '../utils/request';
import FormRenderer from '../components/FormRenderer';
import type { FormValues } from '../types/form';

export default function PublicForm({ demo = false }: { demo?: boolean }) {
  const { formId } = useParams();
  if (demo) return <Fill schema={readingClubConfig} />;
  return <Published key={formId} id={formId!} />;
}
function Published({ id }: { id: string }) {
  const [version, setVersion] = useState<{ schema: FormSchema; version: number }>();
  const [failed, setFailed] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    void request('/api/forms/' + encodeURIComponent(id), PublishedResponseSchema, {
      signal: controller.signal,
    }).then((result) => {
      if (controller.signal.aborted) return;
      if (!result.success)
        setFailed(
          result.error.type === 'HTTP_ERROR' && result.error.status === 404
            ? '表单尚未发布或链接已失效'
            : '暂时无法加载表单',
        );
      else if (result.data.data.schema.id !== id) setFailed('表单编号不匹配');
      else setVersion(result.data.data);
    });
    return () => controller.abort();
  }, [id]);
  if (failed)
    return (
      <main className="fp-center">
        <h1>{failed}</h1>
        <button onClick={() => location.reload()}>重新加载</button>
      </main>
    );
  if (!version) return <main className="fp-center">正在读取表单…</main>;
  return <Fill schema={version.schema} version={version.version} />;
}
function Fill({ schema, version }: { schema: FormSchema; version?: number }) {
  const [values, setValues] = useState<FormValues>({});
  const [errors, setErrors] = useState<FormValues>({});
  const [notice, setNotice] = useState('');
  const conflict = useRef<HTMLDialogElement>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  const requestId = useRef<string>('');
  async function submit(asNew = false) {
    if (sending.current) return;
    const answers = getSubmitValues(schema.fields, values);
    const messages = validateForm(schema.fields, answers);
    setErrors(messages);
    if (Object.keys(messages).length) return;
    if (!version) {
      setDone(true);
      return;
    }
    // 仅在用户确认另存一份并通过校验后，才放弃旧请求编号。
    if (asNew) requestId.current = '';
    setNotice('');
    sending.current = true;
    setBusy(true);
    try {
      requestId.current ||= crypto.randomUUID();
      const result = await request(
        '/api/forms/' + encodeURIComponent(schema.id) + '/submissions',
        ReceiptSchema,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ version, answers, requestId: requestId.current }),
        },
      );
      if (result.success) setDone(true);
      else if (
        result.error.type === 'HTTP_ERROR' &&
        result.error.status === 409 &&
        result.error.code === 'SUBMISSION_CONFLICT'
      ) {
        conflict.current?.showModal();
      } else setNotice('未确认提交成功，填写内容已保留，请重试。');
    } catch {
      setNotice('无法提交，请检查浏览器是否支持安全连接。');
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }
  if (done)
    return (
      <main className="fp-center">
        <h1>{version ? '提交成功' : '演示完成，未保存填写数据'}</h1>
        {!version && <Link to="/">返回工作台</Link>}
      </main>
    );
  return (
    <main className="fp-public">
      {!version && <Link to="/">← 工作台 · 体验填写，不会发送数据</Link>}
      <FormRenderer
        schema={schema}
        formValues={values}
        errors={errors}
        busy={busy}
        onSubmit={() => submit()}
        onReset={() => {
          setValues({});
          setErrors({});
          setNotice('');
        }}
        onFormChange={(key, value) => {
          setValues((prev) => ({ ...prev, [key]: value }));
          setErrors((prev) => {
            const next = { ...prev };
            delete next[key];
            return next;
          });
        }}
      />
      <dialog ref={conflict} className="fp-conflict" aria-label="提交冲突">
        <p role="alert">之前的答案已提交。当前内容与已提交的答案不同，尚未保存。</p>
        <p>确认后会新增一份填写记录，原记录不会被覆盖。</p>
        <div className="fp-recovery-actions">
          <button type="button" onClick={() => conflict.current?.close()}>
            继续编辑
          </button>
          <button
            type="button"
            onClick={() => {
              conflict.current?.close();
              void submit(true);
            }}
          >
            确认另交一份
          </button>
        </div>
      </dialog>
      {notice && <p role="alert">{notice}</p>}
    </main>
  );
}
