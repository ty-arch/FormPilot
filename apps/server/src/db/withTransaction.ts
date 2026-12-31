import type { Pool, PoolClient } from 'pg';

export async function withTransaction<T>(
  pool: Pool,
  callback: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await pool.connect();
  let shouldDestroy = false;
  try {
    await client.query('BEGIN');

    const result = await callback(client);

    await client.query('COMMIT');

    return result;
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch (rollbackError) {
      shouldDestroy = true;
      throw new AggregateError([error, rollbackError], `事务执行和回滚均失败`);
    }
    throw error;
  } finally {
    client.release(shouldDestroy);
  }
}
