# 表单设计草稿接口（PostgreSQL）

草稿保存到 PostgreSQL，重启 API 服务后仍可读取。旧内存数据不会自动迁移。路径中的 ID 使用 `encodeURIComponent` 编码。

每个表单 ID 对应一份设计草稿。预览填写值仅保存在本地。请求和响应均使用 JSON。

## 本地启动

参照 `apps/server/.env.example` 配置 `apps/server/.env`，在项目根目录执行以下命令。

```sh
pnpm --filter @formpilot/server db:migrate
pnpm --filter @formpilot/server dev
```

启动时会检查数据库连接和草稿表，检查通过后才监听 `127.0.0.1:3000`。启动后可访问 `GET /health` 检查 HTTP 服务是否响应。

## 测试

- `pnpm --filter @formpilot/server test` 使用内存仓库或模拟查询，无需连接数据库。
- `pnpm --filter @formpilot/server test:integration` 需要已迁移的 PostgreSQL 测试库和创建 schema 的权限。仓库测试用临时表，HTTP 测试用独立 schema 跨连接验证持久化和并发更新，结束后清理。

## 保存

`PUT /api/drafts/123` 提交完整配置。首次创建传版本 0，更新时传上次读取或保存成功的版本。

```json
{
  "schema": { "id": "123", "title": "员工调查", "fields": [] },
  "version": 0
}
```

创建成功返回 201，更新成功返回 200。服务端在一次原子操作中核对版本、写入配置并递增版本，生成更新时间。

## 读取

`GET /api/drafts/123` 成功返回 200。读取与保存共用以下响应结构。

```json
{
  "code": "OK",
  "data": {
    "schema": { "id": "123", "title": "员工调查", "fields": [] },
    "version": 1,
    "updatedAt": "2026-12-26T08:00:00.000Z"
  }
}
```

## 错误

| HTTP | code                   | 条件                                           |
| ---- | ---------------------- | ---------------------------------------------- |
| 400  | INVALID_JSON           | 无法解析请求体                                 |
| 400  | INVALID_DRAFT_ID       | 路径 ID 编码无效或解码后只有空白               |
| 413  | PAYLOAD_TOO_LARGE      | 请求体超过 1 MiB                               |
| 422  | INVALID_DRAFT          | 配置不合法或版本不是非负安全整数               |
| 422  | DRAFT_ID_MISMATCH      | 路径 ID 与 schema.id 不一致                    |
| 404  | DRAFT_NOT_FOUND        | 读取不存在的草稿，或以非零版本更新不存在的草稿 |
| 409  | DRAFT_VERSION_CONFLICT | 已有草稿的版本与提交版本不同                   |
| 500  | INTERNAL_ERROR         | 服务端内部异常                                 |

```json
{ "code": "DRAFT_VERSION_CONFLICT", "message": "草稿已更新，请核对最新版本" }
```

遇到冲突时保留本地修改，暂停自动重试，拉取远端草稿供用户比较。若上次响应丢失且远端配置与上次提交一致，可同步版本号，保留提交后新增的本地编辑。
