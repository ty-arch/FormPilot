import { readdir, readFile } from 'node:fs/promises';
import type { Pool } from 'pg';
import { parseEnv } from '../config/env.ts';
import { createPool } from './pool.ts';

interface Migration {
  filename: string;
  sql: string;
}

const migrationsDir = new URL('../../migrations/', import.meta.url);

export async function loadMigrations(): Promise<Migration[]> {
  const files = await readdir(migrationsDir);
  const migrations: Migration[] = [];
  const sqlFiles = files.filter((file) => file.endsWith('.sql')).sort();

  for (const filename of sqlFiles) {
    const sql = await readFile(new URL(filename, migrationsDir), 'utf8');
    migrations.push({
      filename,
      sql,
    });
  }

  return migrations;
}

// 由独立部署步骤串行执行，同一数据库同时只运行一个迁移程序。
export async function runMigrations(pool: Pool): Promise<void> {
  const migrations = await loadMigrations();
  await pool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      filename TEXT PRIMARY KEY,
      executed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  const { rows } = await pool.query<{ filename: string }>('SELECT filename FROM schema_migrations');
  const executed = new Set(rows.map((row) => row.filename));

  for (const { filename, sql } of migrations) {
    if (executed.has(filename)) continue;

    console.log('执行迁移', filename);
    const client = await pool.connect();
    let discard = false;
    try {
      await client.query('BEGIN');
      await client.query(sql);
      await client.query('INSERT INTO schema_migrations (filename) VALUES ($1)', [filename]);
      await client.query('COMMIT');
    } catch (error) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackError) {
        // 事务状态未知，不能将该连接交给下一位使用者。
        discard = true;
        throw new AggregateError([error, rollbackError], `迁移和回滚均失败：${filename}`);
      }
      throw error;
    } finally {
      client.release(discard);
    }
  }
}

if (import.meta.main) {
  const pool = createPool(parseEnv(process.env));
  try {
    await runMigrations(pool);
    console.log('数据库迁移完成');
  } finally {
    await pool.end();
  }
}
