# 三批 Review 清单

按下面顺序逐批看，每批先走一遍页面，再读对应的代码。当前工作区还保留了此前完成的发布快照仓库与事务封装。

## 第一批 · 页面和工作台

- [ ] 从 [App.tsx](../apps/web/src/App.tsx) 看路由、按需加载、表单 ID 切换和性能实验入口。
- [ ] 在 [Workspace.tsx](../apps/web/src/pages/Workspace.tsx) 核对新建、搜索和本地草稿恢复。新建两张同名表单，确认编辑互不影响。
- [ ] 打开登录、注册和不存在的地址，检查禁用态、返回工作台和窄屏布局。

## 第二批 · 字段与填写

- [ ] 从 [注册表](../apps/web/src/utils/createField.ts) 跟到 [渲染器](../apps/web/src/components/FormRenderer/FieldRenderer.tsx) 和 [属性面板](../apps/web/src/components/FormEditor/PropertyPanel.tsx)。
- [ ] 试填 0、负数、小数和越界值。多选勾选两项后删除一项，再刷新检查另一项。
- [ ] 对照 [共享校验](../packages/shared/src/submission.ts)、[填写页面](../apps/web/src/pages/PublicForm.tsx)、[服务端](../apps/server/src/publicForms.ts) 和 [数据库测试](../apps/server/tests/publicForms.integration.mjs)。重点看历史版本与重复提交。
- [ ] 区分编辑器预览、体验填写、真实发布链接。前两者不向提交接口发送答案。

## 第三批 · 工程验证

- [ ] 阅读 [Playwright 用例](../e2e/formpilot.spec.ts)，区分浏览器模拟网络与真实数据库测试。
- [ ] 查看 [Compose](../compose.yaml)、[Dockerfile](../Dockerfile)、[Nginx](../infra/nginx.conf) 和 [CI](../.github/workflows/ci.yml)，确认容器启动顺序、数据卷和 SPA 路由回退。
- [ ] 用 git status --short 核对新增文件。git diff 默认不会展示未跟踪文件。

## P0 复查

- [Nginx](../infra/nginx.conf) 首次打开 /editor/sample 后携带 ETag 再请求应返回 304。检查 dist 中实际的哈希资源有一年缓存。访问 /assets/old.js 应返回纯文本 404，不能缓存缺失资源。
- [路由边界](../apps/web/src/App.tsx) 拦截一次填写页的动态导入。网络恢复后点重试，若旧文件已下线则点刷新获取最新入口。页面不会自动刷新。
- [提交冲突](../apps/web/src/pages/PublicForm.tsx) 仅 SUBMISSION_CONFLICT 触发确认框。取消保留内容和编号，明确另交才创建新编号。刷新后的编号恢复留待后续。见 [浏览器回归](../e2e/formpilot.spec.ts)。
- [启动顺序](../compose.yaml) 用 docker compose ps -a 核对 migrate 退出码为 0，server 就绪后 web 才启动。重复启动时检查迁移日志。独立部署任务仍需保证同一数据库同时只有一个迁移程序。
- [就绪检查](../apps/server/src/handleRequest.ts) 进程存活但数据库不可用时，/health 返回 200，/ready 返回 503。异常恢复见 [HTTP 测试](../apps/server/tests/http.test.mjs)。

## 接下来的学习任务

1. 发布 Service。复用 [发布事务](../apps/server/src/publishing/publishTransaction.ts)，锁定草稿，检查期望版本，处理同一草稿重复发布，分配发布编号。验证两个请求同时发布时只有一个快照。
2. 发布 HTTP 接口与编辑器按钮。等待最新草稿保存确认，再发起发布并展示填写链接。覆盖断网、冲突和响应丢失。
3. 账号与权限。接入认证、所有者检查、按用户分页查询和账号隔离的本地缓存。此后再考虑开放外部访问。
4. 填写结果管理。按发布版本还原历史字段，分页展示结果，明确撤回、旧链接和保留策略。
5. 拖拽、撤销重做、性能复测和 AI 辅助生成按后续学习进度安排。

## 复盘问题

- 表单编辑器为什么要按 formId 重挂载？哪些状态需要保留？
- 用户填写期间发布新版本，服务端应该按哪个版本解释答案？
- 请求成功后响应丢失，为什么唯一约束还需要配合请求编号和内容比较？
