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
  const keys = [`formpilot:schema:${id}:v2`, `formpilot:values:userId:${id}:v2`];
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
  const saved = { a: '张三', b: '李四' };
  try {
    localStorage.setItem(keys[1], JSON.stringify(saved));
    await render('before');
    await act(() => find('#a').focus());
    await input('#editor-label', '真实姓名');
    await click('.field-actions button:nth-child(2)');
    await click('.field-delete');
    await leave();
    const after: FormSchema = read(0);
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
    await act(() => find('#a').focus());
    await input('#a', '失焦前');
    await act(() => find('#a').blur());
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
  } finally {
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
