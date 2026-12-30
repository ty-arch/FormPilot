import { z } from 'zod';

export const EnvSchema = z.object({
  PGHOST: z.string().trim().min(1),
  PGPORT: z.string().trim().regex(/^\d+$/).transform(Number).pipe(z.int().min(1).max(65535)),
  PGDATABASE: z.string().trim().min(1),
  PGUSER: z.string().trim().min(1),
  PGPASSWORD: z.string().min(1),
});

export type Env = z.output<typeof EnvSchema>;

export function parseEnv(source: NodeJS.ProcessEnv): Env {
  const result = EnvSchema.safeParse(source);
  if (result.success) {
    return result.data;
  }

  const fields = new Set(result.error.issues.map((issue) => issue.path.join('.')));
  throw new Error(`环境变量配置错误：${[...fields].join('、')}`);
}
