import { Pool } from 'pg';
import type { Env } from '../config/env.ts';

export function createPool(env: Env): Pool {
  const pool = new Pool({
    host: env.PGHOST,
    port: env.PGPORT,
    database: env.PGDATABASE,
    user: env.PGUSER,
    password: env.PGPASSWORD,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 3_000,
  });

  pool.on('error', (error) => {
    console.error('空闲数据库连接异常', error.name);
  });
  return pool;
}
