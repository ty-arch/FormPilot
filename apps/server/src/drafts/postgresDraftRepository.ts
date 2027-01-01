import type { Pool, PoolClient } from 'pg';

import { DraftSchema, type Draft, type FormSchema } from '@formpilot/shared';
import type { DraftRepository, SaveDraftResult } from './draftRepository.ts';

interface DraftRow {
  id: string;
  title: string;
  config: unknown;
  version: number;
  updated_at: Date;
}

type Queryable = Pick<Pool, 'query'>;

export class InvalidStoredDraftError extends Error {
  constructor(paths: string[]) {
    // 入口会记录异常，只保留字段路径，避免输出草稿正文。
    super(`数据库草稿格式错误：${paths.join('、')}`);
    this.name = 'InvalidStoredDraftError';
  }
}

function splitSchema(schema: FormSchema) {
  const { id, title, ...config } = schema;
  return {
    id,
    title,
    config,
  };
}

function toDraft(row: DraftRow): Draft {
  if (typeof row.config !== 'object' || row.config === null || Array.isArray(row.config)) {
    throw new InvalidStoredDraftError(['config']);
  }
  if (!(row.updated_at instanceof Date) || !Number.isFinite(row.updated_at.getTime())) {
    throw new InvalidStoredDraftError(['updated_at']);
  }

  const draft = {
    schema: {
      ...row.config,
      title: row.title,
      id: row.id,
    },
    version: row.version,
    updatedAt: row.updated_at.toISOString(),
  };
  const result = DraftSchema.safeParse(draft);

  if (!result.success) {
    const paths = result.error.issues.map((issue) => issue.path.join('.') || 'draft');
    throw new InvalidStoredDraftError([...new Set(paths)]);
  }

  return result.data;
}

// 加锁查询只接收事务连接，避免 pool.query 在单条语句结束时就释放锁。
export async function findDraftByIdForUpdate(
  client: PoolClient,
  id: string,
): Promise<Draft | undefined> {
  const { rows } = await client.query<DraftRow>(
    'SELECT id, title, config, version, updated_at FROM drafts WHERE id = $1 FOR UPDATE',
    [id],
  );
  return rows.length === 0 ? undefined : toDraft(rows[0]);
}

export class PostgresDraftRepository implements DraftRepository {
  private readonly pool: Queryable;

  constructor(pool: Queryable) {
    this.pool = pool;
  }

  async findById(id: string): Promise<Draft | undefined> {
    // 连接和查询异常直接向上传递，只有查询成功且没有记录才表示不存在。
    const { rows } = await this.pool.query<DraftRow>(
      'SELECT id, title, config, version, updated_at FROM drafts WHERE id = $1',
      [id],
    );
    if (rows.length === 0) return undefined;
    return toDraft(rows[0]);
  }

  async saveIfVersionMatches(
    schema: FormSchema,
    expectedVersion: number,
  ): Promise<SaveDraftResult> {
    const { id, title, config } = splitSchema(schema);
    if (expectedVersion === 0) {
      const { rows } = await this.pool.query<DraftRow>(
        `INSERT INTO drafts (id, title, config)
         VALUES ($1, $2, $3)
         ON CONFLICT (id) DO NOTHING
         RETURNING id, title, config, version, updated_at`,
        [id, title, config],
      );
      if (rows.length === 1) {
        return {
          status: 'success',
          type: 'CREATE',
          draft: toDraft(rows[0]),
        };
      }
      return this.resolveSaveFailure(id);
    }

    const { rows } = await this.pool.query<DraftRow>(
      `UPDATE drafts
       SET title = $2, config = $3, version = version + 1, updated_at = NOW()
       WHERE id = $1 AND version = $4
       RETURNING id, title, config, version, updated_at`,
      [id, title, config, expectedVersion],
    );
    if (rows.length === 1) {
      return {
        status: 'success',
        type: 'UPDATE',
        draft: toDraft(rows[0]),
      };
    }

    return this.resolveSaveFailure(id);
  }

  private async resolveSaveFailure(
    id: string,
  ): Promise<Extract<SaveDraftResult, { status: 'fail' }>> {
    const { rows } = await this.pool.query<{ version: number }>(
      'SELECT version FROM drafts WHERE id = $1',
      [id],
    );
    if (rows.length === 0) return { status: 'fail', code: 'DRAFT_NOT_FOUND' };
    return {
      status: 'fail',
      code: 'DRAFT_VERSION_CONFLICT',
      currentVersion: rows[0].version,
    };
  }
}
