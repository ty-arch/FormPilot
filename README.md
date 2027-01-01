# FormPilot

用可视化编辑器创建表单，在同一份配置上预览、校验并收集填写结果。当前版本供本地开发使用，尚未接入身份认证，请勿将 API 暴露到公网。

## 快速体验

使用 Node.js 22.23.2 和 pnpm 11.21.0。在仓库根目录执行以下命令。

```sh
pnpm install --frozen-lockfile
pnpm dev
```

打开 [工作台](http://localhost:5173/)，新建表单，添加字段后点击「预览表单」。仅启动前端也可使用本地草稿，远端同步会提示不可用。工作台展示当前浏览器、当前来源中的表单和读书俱乐部示例，不会从服务端列举用户数据。

| 入口 | 用途 |
| --- | --- |
| `/`、`/workspace` | 搜索本地草稿、新建、打开已有配置 |
| `/editor/readingClub` | 原有读书俱乐部编辑器，其他表单用各自的 ID |
| `/demo` | 体验移动端填写，只校验，不上传或存储 |
| `/f/:formId` | 读取已发布版本，提交到 PostgreSQL。没有发布快照时显示未发布 |
| `/login`、`/register` | 仅展示界面，输入和提交已禁用 |
| `/?perf=1000` | 开发模式下的性能实验，也支持 100、500 |

## 连接本机 PostgreSQL

准备独立的开发数据库，参考 [环境变量示例](apps/server/.env.example) 设置 `apps/server/.env`。已有文件请保留，本地 PostgreSQL 端口可按实际情况填写，例如 5433。

```sh
pnpm --filter @formpilot/server db:check
pnpm --filter @formpilot/server db:migrate
pnpm --filter @formpilot/server dev
```

迁移会在当前配置的数据库创建缺失的表，请先确认数据库名称。此版本启动时检查 drafts、published_versions、submissions 三张表。生产式启动和开发启动都需要先应用迁移。另开终端运行 `pnpm dev`。Vite 代理 /api 到 127.0.0.1:3000。可通过 [健康检查](http://127.0.0.1:3000/health) 验证进程。

新表单先保存在本地。服务端返回草稿不存在时，点击「创建远程草稿」并确认，之后按版本自动同步。预览填写值不会上传到草稿接口。发布服务与编辑器发布按钮仍待实现，[集成测试](apps/server/tests/publicForms.integration.mjs) 使用隔离的快照验证真实填写与落库。

## Docker 本地环境

```sh
docker compose config -q
docker compose up --build
```

打开 [容器工作台](http://127.0.0.1:8080/)。Nginx 提供静态文件与 API 代理，数据库就绪后，独立的 migrate 服务依次执行待应用的迁移，成功退出后 server 才会启动。看到 migrate 显示 Exited (0) 属于正常情况。后端 /health 检查进程，/ready 额外查询数据库，失败时返回 503。web 等待 /ready 成功后启动。单独重启 server 不执行迁移。多个部署流程共享数据库时，仍需串行调度迁移。PostgreSQL 18 使用独立命名卷，不连接本机的开发数据库。可在首次启动前通过环境变量 FORMPILOT_DB_PASSWORD 替换本地演示密码。停止使用 `docker compose down`，保留数据卷。不同端口或域名不共享浏览器草稿。

## 验证

```sh
pnpm check
pnpm --filter @formpilot/server typecheck
pnpm -r --if-present test
pnpm --filter @formpilot/server test:integration
pnpm exec playwright install chromium
pnpm test:e2e
pnpm build
pnpm preview
```

数据库集成测试需要已迁移的测试库。Playwright 自动启动 5188 端口的 Vite，浏览器测试使用隔离上下文和模拟 API。Windows 检测到标准路径的 Chrome 时默认使用它，可设置 PLAYWRIGHT_CHANNEL。回归测试会主动模拟存储空间不足，预期日志中会出现 QuotaExceededError。生产构建预览只提供静态资源。

- [架构与数据流](docs/architecture.md)
- [三批 Review 与后续任务](docs/review.md)
- [持续集成](.github/workflows/ci.yml)
