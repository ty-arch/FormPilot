import { parseEnv } from '../config/env.ts';
import { createPool } from './pool.ts';

const pool = createPool(parseEnv(process.env));

try {
  console.log('查询前连接数', pool.totalCount);
  const result = await pool.query(
    'SELECT current_database() AS database, current_user AS role, inet_server_port() AS port',
  );
  console.log('已连接 PostgreSQL', result.rows[0]);
  console.log('查询后连接数', pool.totalCount, '空闲', pool.idleCount, '等待', pool.waitingCount);
} catch (error) {
  const code = error instanceof Error && 'code' in error ? error.code : 'UNKNOWN';
  console.error('数据库连接检查失败', code);
  process.exitCode = 1;
} finally {
  await pool.end();
}
