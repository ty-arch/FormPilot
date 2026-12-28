// pnpm dev 后访问 /tests/editor.html。只使用本次生成的临时草稿。
import { act, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import FormEditor from '../src/components/FormEditor';
import type { FormSchema } from '../src/types/form';
import getSubmitValues from '../src/utils/getSubmitValues';

function check(ok: boolean, message: string) {
  if (!ok) throw new Error(message);
}

async function run() {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  const id = 'test-' + crypto.randomUUID();
  const keys = [`formpilot:schema:${id}:v3`, `formpilot:values:userId:${id}:v2`];
  const schema: FormSchema = {
    id,
    title: '回归测试',
    fields: ['a', 'b'].map((key) => ({
      id: key,
      type: 'input',
      label: key,
      required: true,
    })),
  };
  const host = document.querySelector<HTMLElement>('#fixture')!;
  const root = createRoot(host);
  const render = (key: string) =>
    act(() =>
      root.render(
        <StrictMode>
          <FormEditor key={key} initialSchema={schema} />
        </StrictMode>,
      ),
    );
  const read = (index: number) => JSON.parse(localStorage.getItem(keys[index])!);
  const find = (selector: string) => {
    const element = host.querySelector<HTMLElement>(selector);
    if (!element) throw new Error('未找到 ' + selector);
    return element;
  };
  const click = (selector: string) => act(() => find(selector).click());
  const input = (selector: string, value: string) =>
    act(() => {
      const element = find(selector);
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(
        element,
        value,
      );
      element.dispatchEvent(new Event('input', { bubbles: true }));
    });
  const leave = () =>
    act(() => {
      window.dispatchEvent(new Event('pagehide'));
    });
  const originalFetch = window.fetch;
  const oldKey = `formpilot:schema:${id}:v2`;
  window.fetch = async () =>
    Response.json({ code: 'DRAFT_NOT_FOUND', message: '测试草稿不存在' }, { status: 404 });
  const saved = { a: '张三', b: '李四' };
  async function testDraftFailure(failure: 'values' | 'schema' | 'retry') {
    await act(() => root.render(null));
    localStorage.setItem(keys[0], JSON.stringify({ schema, confirmedVersion: 0, dirty: false }));
    localStorage.setItem(keys[1], JSON.stringify(saved));
    await render(failure);
    const original = Storage.prototype.setItem;
    const blockedKey = keys[failure === 'schema' ? 0 : 1];
    let blocked = true;
    let writes = 0;
    Storage.prototype.setItem = function (key, value) {
      if (this === localStorage && key === blockedKey) {
        if (blocked) throw new DOMException('测试模拟写入失败', 'QuotaExceededError');
        writes++;
      }
      original.call(this, key, value);
    };
    try {
      await click('[aria-label="b的操作"] .field-delete');
      await leave();
      check(Boolean(host.querySelector('[role="alert"]')), '缺少保存失败提示');
      const fields: FormSchema['fields'] = read(0).schema.fields;
      check(fields.some((field) => field.id === 'b') === (failure === 'schema'), '配置保存异常');
      check(Object.hasOwn(read(1), 'b') === (failure !== 'schema'), '填写值保存异常');
      if (failure === 'retry') {
        await input('#a', '最新输入');
        blocked = false;
        await click('[role="alert"] button');
        check(!host.querySelector('[role="alert"]'), '重试成功后仍提示失败');
        check(read(1).a === '最新输入' && !Object.hasOwn(read(1), 'b'), '重试写入了旧数据');
        for (let i = 0; i < 9; i++) await leave();
        check(writes === 1, '无更新时重复写入');
      } else {
        // 保持故障直到旧实例卸载，避免卸载补写掩盖两份数据不一致。
        await render(failure + '-restored');
        const b = host.querySelector<HTMLInputElement>('#b');
        if (failure === 'schema') {
          check(b?.value === '', '恢复旧配置后 B 应为空');
        } else {
          check(!b && Object.hasOwn(read(1), 'b'), '未复现孤立填写值');
          check(!Object.hasOwn(getSubmitValues(fields, read(1)), 'b'), '孤立填写值进入提交');
        }
      }
    } finally {
      Storage.prototype.setItem = original;
    }
  }
  try {
    localStorage.setItem(keys[1], JSON.stringify(saved));
    await render('before');
    await click('#a');
    check(find('.editor-field').dataset.selected === 'true', '点击后未选中字段 A');
    await input('#editor-label', '真实姓名');
    await click('.field-actions button:nth-child(2)');
    await click('.field-delete');
    await leave();
    const after: FormSchema = read(0).schema;
    check(
      after.fields.length === 1 &&
        after.fields[0].id === 'a' &&
        after.fields[0].label === '真实姓名',
      '改名、排序或删除失败',
    );
    check(find('.editor-field').dataset.selected === 'true', '选中项丢失');
    check(!Object.hasOwn(read(1), 'b') && read(1).a === '张三', '草稿残留或误删');
    check(!Object.hasOwn(getSubmitValues(after.fields, saved), 'b'), '提交残留');
    await input('#a', '123');
    await input('#a', '456');
    check(read(1).a === '张三', '防抖期间提前写入');
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 600));
    });
    check(read(1).a === '456', '防抖未保存最新值');
    // 后台标签页的原生 focus/blur 不可靠，直接模拟 React 监听的冒泡事件。
    await act(() => {
      find('#a').dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    });
    await input('#a', '失焦前');
    await act(() => {
      find('#a').dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
    });
    check(read(1).a === '失焦前', '失焦未补写');
    await input('#a', '离开前');
    await leave();
    check(read(1).a === '离开前', '页面离开时未补写');
    await input('#a', '卸载前');
    await act(() => root.render(null));
    check(read(1).a === '卸载前', '卸载时未补写');
    await render('restore');
    check((find('#a') as HTMLInputElement).value === '卸载前', '恢复失败');
    await click('.editor-bar button');
    await click('button[type=reset]');
    await click('button[type=submit]');
    check(find('#a').getAttribute('aria-invalid') === 'true', '必填未报错');
    await input('#a', '正常');
    check(find('#a').getAttribute('aria-invalid') === 'false', '校验错误未清理');
    await click('.editor-bar button');
    await click('.library button:nth-of-type(2)');
    const select = host.querySelector('select')!;
    await act(() => {
      select.selectedIndex = 1;
      select.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await leave();
    check(Boolean(read(1)[select.id]), '选项未保存');
    await click('.option-row button');
    await leave();
    check(!Object.hasOwn(read(1), select.id) && select.value === '', '删除选项后值残留');
    await click('.properties > button');
    check(!host.querySelector('[data-selected=true]'), '删除当前项后仍然选中');
    await testDraftFailure('values');
    await testDraftFailure('schema');
    await testDraftFailure('retry');
    await act(() => root.render(null));
    const broken = '{"fields":';
    localStorage.setItem(keys[0], broken);
    const validValues = localStorage.getItem(keys[1]);
    await render('broken');
    const recoveryClick = (text: string) =>
      act(() => {
        const button = Array.from(host.querySelectorAll('button')).find(
          (item) => item.textContent === text,
        );
        if (!button) throw new Error('未找到恢复操作 ' + text);
        button.click();
      });
    check(
      !host.querySelector('#a') && Boolean(host.querySelector('.draft-recovery')),
      '未保护损坏配置',
    );
    await recoveryClick('重置表单配置');
    await recoveryClick('取消');
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 600));
    });
    await leave();
    check(localStorage.getItem(keys[0]) === broken, '取消后覆盖了损坏草稿');
    await recoveryClick('重置表单配置');
    await recoveryClick('确认重置');
    check(Boolean(host.querySelector('#b')), '重置后没有恢复初始配置');
    check(localStorage.getItem(keys[1]) === validValues, '重置配置误清空填写数据');
    await act(() => root.render(null));
    localStorage.setItem(keys[1], '{"a":42}');
    await render('bad-values');
    await recoveryClick('重置填写数据');
    localStorage.setItem(keys[1], JSON.stringify(saved));
    await recoveryClick('确认重置');
    check(read(1).a === '张三', '覆盖了其他页面更新的草稿');
    await recoveryClick('重新读取');
    check((find('#a') as HTMLInputElement).value === '张三', '没有重新读取最新草稿');
    await act(() => root.render(null));
    localStorage.setItem(keys[1], '[]');
    await render('clear-values');
    await recoveryClick('重置填写数据');
    await recoveryClick('确认重置');
    check(
      (find('#a') as HTMLInputElement).value === '' && read(0).schema.fields.length === 2,
      '填写数据重置异常',
    );

    await act(() => root.render(null));
    localStorage.removeItem(keys[0]);
    localStorage.setItem(oldKey, JSON.stringify(schema));
    let version = 5;
    const response = () =>
      Response.json({ code: 'OK', data: { schema, version, updatedAt: new Date().toISOString() } });
    window.fetch = async () => response();
    localStorage.setItem(keys[0], broken);
    await render('corrupted-v3');
    check(!!host.querySelector('.draft-recovery'), '损坏的 v3 被旧版静默覆盖');
    await recoveryClick('重置表单配置');
    await recoveryClick('用旧版草稿恢复配置');
    check(read(0).dirty && read(0).schema.id === id, '手动恢复旧版失败');
    await act(() => root.render(null));
    localStorage.removeItem(keys[0]);
    await render('migration');
    await leave();
    check(
      read(0).dirty && read(0).confirmedVersion === 0 && !!localStorage.getItem(oldKey),
      '迁移丢失旧草稿或误标记为已同步',
    );
    check(
      find('[role=status]').textContent?.includes('同步已暂停') === true,
      '旧草稿被远程版本覆盖',
    );
    await act(() => root.render(null));
    localStorage.setItem(keys[0], JSON.stringify({ schema, confirmedVersion: 5, dirty: false }));
    const requests: { schema: FormSchema; version: number }[] = [];
    let resolveSave: (value: Response) => void = () => {};
    let signal: AbortSignal | null | undefined;
    window.fetch = async (_, options) => {
      if (options?.method !== 'PUT') return response();
      requests.push(JSON.parse(String(options.body)));
      signal = options.signal;
      return new Promise<Response>((resolve) => {
        resolveSave = resolve;
      });
    };
    const wait = () =>
      act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 550));
      });
    await render('sync');
    await click('#a');
    await input('#editor-label', 'A');
    check(read(0).schema.fields[0].label === 'a', '普通配置编辑应保留防抖');
    await wait();
    await input('#editor-label', 'AB');
    await wait();
    check(requests.length === 1 && !signal?.aborted, '保存期间重复发送或错误取消');
    version++;
    await act(async () => {
      resolveSave(response());
    });
    // 不等待防抖、不触发失焦或 pagehide，模拟新页面立即读取。
    const confirmed = read(0);
    check(
      confirmed.confirmedVersion === 6 &&
        confirmed.dirty &&
        confirmed.schema.fields[0].label === 'AB',
      '确认 A 后应立即写入最新的 AB、版本 6 和待同步标记',
    );
    await wait();
    check(
      requests.length === 2 &&
        requests[1].schema.fields[0].label === 'AB' &&
        requests[1].version === 6,
      '未用新版本发送最新修改',
    );
    await act(async () => {
      resolveSave(
        Response.json({ code: 'DRAFT_VERSION_CONFLICT', message: '冲突' }, { status: 409 }),
      );
      version++;
    });
    await wait();
    check(
      requests.length === 2 && find('[role=status]').textContent?.includes('同步已暂停') === true,
      '版本冲突后未暂停',
    );
    await leave();
    check(read(0).dirty && read(0).confirmedVersion === 6, '版本冲突丢失待保存状态');
    version = 6;
    await render('unmount');
    await wait();
    await act(() => root.render(null));
    check(requests.length === 3 && signal?.aborted === true, '卸载未取消 PUT');
    window.fetch = async () => {
      throw new TypeError('offline');
    };
    await render('offline');
    check(
      find('[role=status]').textContent?.includes('无法连接') === true && read(0).dirty,
      '断网未保留修改',
    );
    let remoteSchema = schema;
    window.fetch = async (_, options) => {
      if (options?.method === 'PUT') {
        remoteSchema = JSON.parse(String(options.body)).schema;
        version++;
        throw new TypeError('response lost');
      }
      return Response.json({
        code: 'OK',
        data: { schema: remoteSchema, version, updatedAt: new Date().toISOString() },
      });
    };
    await click('.draft-status button');
    await wait();
    check(
      version === 7 && find('[role=status]').textContent?.includes('无法连接') === true,
      '未模拟响应丢失',
    );
    await click('#a');
    await input('#editor-label', 'ABC');
    await click('.draft-status button');
    check(
      read(0).confirmedVersion === 7 && read(0).dirty && read(0).schema.fields[0].label === 'ABC',
      '核对提交快照后丢失后续编辑',
    );
    await wait();
    await click('.draft-status button');
    const synced = read(0);
    check(
      synced.confirmedVersion === 8 && !synced.dirty && synced.schema.fields[0].label === 'ABC',
      '同步完成后应立即持久化版本并清除待同步标记',
    );
  } finally {
    window.fetch = originalFetch;
    localStorage.removeItem(oldKey);
    await act(() => root.unmount());
    keys.forEach((key) => localStorage.removeItem(key));
  }
}
const result = document.querySelector('#result')!;
run().then(
  () => {
    result.textContent = 'PASS · 编辑器与草稿回归测试通过';
  },
  (error) => {
    result.textContent = 'FAIL · ' + String(error);
    console.error(error);
  },
);
