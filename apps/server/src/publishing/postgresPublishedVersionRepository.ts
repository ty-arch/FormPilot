import type { Pool, PoolClient } from 'pg';
import { PublishedVersionSchema, type Draft, type PublishedVersion } from '@formpilot/shared';
import type {
  PublishedVersionReader,
  PublishedVersionRepository,
} from './publishedVersionRepository.ts';

interface PublishedRow {
  id: string;
  form_id: string;
  version: number;
  draft_version: number;
  title: string;
  config: unknown;
  published_at: Date;
}

const columns = 'id, form_id, version, draft_version, title, config, published_at';

function toVersion(row: PublishedRow): PublishedVersion {
  const { config, published_at } = row;
  if (!config || typeof config !== 'object' || Array.isArray(config)) {
    throw new Error('发布快照的 config 格式错误');
  }
  if (!(published_at instanceof Date) || !Number.isFinite(published_at.getTime())) {
    throw new Error('发布快照的 published_at 格式错误');
  }
  const result = PublishedVersionSchema.safeParse({
    id: row.id,
    schema: { ...config, id: row.form_id, title: row.title },
    version: row.version,
    draftVersion: row.draft_version,
    publishedAt: published_at.toISOString(),
  });
  if (!result.success) {
    const paths = result.error.issues.map((issue) => issue.path.join('.'));
    throw new Error(`发布快照格式错误：${paths.join('、')}`);
  }
  return result.data;
}

export function createPublishedVersionReader(db: Pick<Pool, 'query'>): PublishedVersionReader {
  const select = `SELECT ${columns} FROM published_versions WHERE form_id = $1`;
  async function read(sql: string, params: (string | number)[]) {
    const { rows } = await db.query<PublishedRow>(sql, params);
    return rows.length === 0 ? undefined : toVersion(rows[0]);
  }
  return {
    findLatest: (id) => read(`${select} ORDER BY version DESC LIMIT 1`, [id]),
    findByVersion: (id, version) => read(`${select} AND version = $2`, [id, version]),
    findByDraftVersion: (id, source) => read(`${select} AND draft_version = $2`, [id, source]),
  };
}

export function createPublishedVersionRepository(client: PoolClient): PublishedVersionRepository {
  return {
    ...createPublishedVersionReader(client),
    async create(draft: Draft, version: number) {
      const { id, title, ...config } = draft.schema;
      const { rows } = await client.query<PublishedRow>(
        `INSERT INTO published_versions (form_id, version, draft_version, title, config)
         VALUES ($1, $2, $3, $4, $5) RETURNING ${columns}`,
        [id, version, draft.version, title, config],
      );
      return toVersion(rows[0]);
    },
  };
}
