import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Pool } from 'pg';
import { SubmissionSchema, getSubmitValues, validateForm } from '@formpilot/shared';
import { createPublishedVersionReader } from './publishing/postgresPublishedVersionRepository.ts';
import { readJsonBody } from './readJsonBody.ts';
import { sendJson } from './sendJson.ts';

function missing(res: ServerResponse) {
  return sendJson(res, { code: 'NOT_PUBLISHED', message: '找不到发布版本' }, { status: 404 });
}

export function createPublicForms(db: Pick<Pool, 'query'>) {
  const reader = createPublishedVersionReader(db);
  return {
    async get(id: string, res: ServerResponse) {
      const snapshot = await reader.findLatest(id);
      if (!snapshot) return missing(res);
      return sendJson(res, { code: 'OK', data: snapshot });
    },
    async submit(id: string, req: IncomingMessage, res: ServerResponse) {
      const body = await readJsonBody(req, 1024 * 1024);
      if (!body.ok)
        return sendJson(
          res,
          { code: body.code, message: '请求体过大或格式错误' },
          { status: body.code === 'INVALID_JSON' ? 400 : 413 },
        );
      const parsed = SubmissionSchema.safeParse(body.data);
      if (!parsed.success)
        return sendJson(
          res,
          { code: 'INVALID_SUBMISSION', message: '提交格式错误' },
          { status: 400 },
        );
      const { version, requestId } = parsed.data;
      // 打开页面后可能又发布了新版本，始终使用填写时的版本校验。
      const snapshot = await reader.findByVersion(id, version);
      if (!snapshot) return missing(res);
      const fields = snapshot.schema.fields;
      const answers = getSubmitValues(fields, parsed.data.answers);
      if (Object.keys(validateForm(fields, answers)).length)
        return sendJson(
          res,
          { code: 'INVALID_SUBMISSION', message: '请检查填写内容' },
          { status: 400 },
        );
      const params = [snapshot.id, requestId, answers];
      const inserted = await db.query<{ id: string }>(
        'INSERT INTO submissions(published_version_id, request_id, answers) VALUES ($1,$2,$3) ON CONFLICT (published_version_id,request_id) DO NOTHING RETURNING id',
        params,
      );
      // 并发提交可能等待另一事务提交，下一条语句读取已提交的回执。
      const receipt =
        inserted.rows[0] ??
        (
          await db.query<{ id: string }>(
            'SELECT id FROM submissions WHERE published_version_id=$1 AND request_id=$2 AND answers=$3::jsonb',
            params,
          )
        ).rows[0];
      if (!receipt)
        return sendJson(
          res,
          { code: 'SUBMISSION_CONFLICT', message: '重复提交的内容不一致' },
          { status: 409 },
        );
      return sendJson(res, { code: 'OK', data: receipt });
    },
  };
}
