import { test, expect, type Page } from '@playwright/test';
test('原编辑器草稿、恢复、并发同步回归', async ({ page }) => {
  await page.goto('/tests/editor.html');
  await expect(page.getByText(/PASS ·|FAIL ·/)).toContainText('PASS', { timeout: 25000 });
});
test('创建、扩展字段、预览、刷新和搜索', async ({ page }) => {
  await page.route('**/api/drafts/**', (route) =>
    route.fulfill({ status: 404, json: { code: 'DRAFT_NOT_FOUND', message: '尚未创建' } }),
  );
  await page.goto('/');
  await page.getByText('新建表单').click();
  await page.getByLabel('表单标题').fill('课程反馈');
  await page.getByText('创建并编辑').click();
  for (const name of ['多行文本', '数字', '单选', '多选'])
    await page.locator('.library').getByRole('button', { name, exact: true }).click();
  await page.getByLabel('字段名称').fill('感兴趣的主题');
  await page.locator('#editor-required').check();
  await page.getByText('预览表单').click();
  await page.getByRole('button', { name: '提交' }).click();
  await expect(page.getByRole('alert').filter({ hasText: '字段必填' })).toBeVisible();
  await page.getByPlaceholder('请输入详细内容').fill('希望有更多练习');
  await page.getByPlaceholder('请输入数字').fill('3.5');
  await page.getByRole('radio').first().check();
  await page.getByRole('checkbox').first().check();
  await page.getByRole('checkbox').last().check();
  await page.getByRole('button', { name: '提交' }).click();
  await expect(page.getByText(/预览校验通过/)).toBeVisible();
  await page.reload();
  await expect(page.locator('.fp-options input:checked')).toHaveCount(3);
  await page.setViewportSize({ width: 375, height: 800 });
  await page.locator('.fp-options legend').last().click();
  await page.locator('.option-row button').first().click();
  await expect(page.locator('.fp-options input:checked')).toHaveCount(2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('link', { name: '返回工作台' }).click();
  await page.getByPlaceholder('搜索表单标题').fill('反馈');
  await expect(page.locator('.fp-cards h3')).toHaveText('课程反馈');
});
async function mockScoreForm(page: Page) {
  await page.route('**/api/forms/sample', (r) =>
    r.fulfill({
      json: {
        code: 'OK',
        data: {
          id: crypto.randomUUID(),
          publishedAt: new Date().toISOString(),
          version: 2,
          draftVersion: 6,
          schema: {
            id: 'sample',
            title: '反馈',
            fields: [
              { type: 'number', id: 'score', label: '评分', required: true, min: 1, max: 5 },
            ],
          },
        },
      },
    }),
  );
}
test('公开填写绑定发布版本，失败重试复用请求编号', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 760 });
  await mockScoreForm(page);
  const payloads: unknown[] = [];
  await page.route('**/api/forms/sample/submissions', (r) => {
    payloads.push(r.request().postDataJSON());
    return payloads.length === 1
      ? r.abort()
      : r.fulfill({ json: { code: 'OK', data: { id: crypto.randomUUID() } } });
  });
  await page.goto('/f/sample');
  await page.getByLabel(/评分/).fill('6');
  const submit = page.getByText('提交', { exact: true });
  await submit.click();
  await expect(page.getByText(/不能大于/)).toBeVisible();
  await page.getByLabel(/评分/).fill('5');
  await submit.click();
  await expect(page.getByText(/未确认提交成功/)).toBeVisible();
  await submit.click();
  await expect(page.getByText('提交成功')).toBeVisible();
  expect(payloads).toHaveLength(2);
  expect(payloads[0]).toMatchObject({ version: 2, answers: { score: '5' } });
  expect(payloads[0]).toEqual(payloads[1]);
});
test('移动端页面、账号入口与失效链接', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  for (const [url, text] of [
    ['/', '我的表单'],
    ['/login', '登录 FormPilot'],
    ['/register', '注册 FormPilot'],
    ['/demo', '读书俱乐部'],
    ['/missing', '404'],
  ]) {
    await page.goto(url);
    await expect(page.getByText(text, { exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  }
  await page.route('**/api/forms/no', (r) =>
    r.fulfill({ status: 404, json: { code: 'NOT_PUBLISHED', message: '未发布' } }),
  );
  await page.goto('/f/no');
  await expect(page.getByText(/尚未发布/)).toBeVisible();
});

test('冲突保留答案，只有明确另交一份才换编号，后续重试沿用新编号', async ({ page }) => {
  await mockScoreForm(page);
  const sent: { requestId: string; answers: { score: string } }[] = [];
  await page.route('**/api/forms/sample/submissions', (r) => {
    sent.push(r.request().postDataJSON());
    if (sent.length <= 2)
      return r.fulfill({ status: 409, json: { code: 'SUBMISSION_CONFLICT', message: '内容不同' } });
    if (sent.length === 3) return r.abort();
    return r.fulfill({ json: { code: 'OK', data: { id: crypto.randomUUID() } } });
  });
  await page.goto('/f/sample');
  const score = page.getByLabel(/评分/);
  const submit = page.getByRole('button', { name: '提交', exact: true });
  await score.fill('4');
  await submit.click();
  await expect(page.getByRole('alert')).toContainText('之前的答案已提交');
  await page.getByText('继续编辑').click();
  await expect(score).toHaveValue('4');
  expect(sent).toHaveLength(1);
  await score.fill('5');
  await submit.click();
  await page.getByText('确认另交一份').click();
  await expect(page.getByText(/未确认提交成功/)).toBeVisible();
  await submit.click();
  await expect(page.getByText('提交成功')).toBeVisible();
  expect(sent).toHaveLength(4);
  expect(sent[0].requestId).toBe(sent[1].requestId);
  expect(sent[2].requestId).not.toBe(sent[1].requestId);
  expect(sent[2].answers.score).toBe('5');
  expect(sent[3]).toEqual(sent[2]);
});
test('懒加载失败时提供重试和刷新入口', async ({ page }) => {
  await page.route('**/pages/PublicForm.tsx*', (r) => r.abort(), { times: 1 });
  await page.goto('/demo');
  await expect(page.getByText('页面加载失败')).toBeVisible();
  await expect(page.getByRole('button', { name: '刷新页面' })).toBeVisible();
  await page.getByRole('button', { name: '重试' }).click();
  await expect(page.getByText('读书俱乐部', { exact: true })).toBeVisible();
});
