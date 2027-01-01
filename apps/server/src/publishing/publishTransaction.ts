import type { Pool } from 'pg';
import type { Draft } from '@formpilot/shared';
import { withTransaction } from '../db/withTransaction.ts';
import { findDraftByIdForUpdate } from '../drafts/postgresDraftRepository.ts';
import { createPublishedVersionRepository } from './postgresPublishedVersionRepository.ts';
import type { PublishedVersionRepository } from './publishedVersionRepository.ts';

interface PublishRepositories {
  drafts: { findByIdForUpdate(id: string): Promise<Draft | undefined> };
  versions: PublishedVersionRepository;
}

export type RunPublishTransaction = <T>(
  callback: (repositories: PublishRepositories) => Promise<T>,
) => Promise<T>;

// 每次调用只借一个连接，锁定草稿和写入快照都在这个事务中完成。
export function createPublishTransaction(pool: Pool): RunPublishTransaction {
  return (callback) =>
    withTransaction(pool, (client) =>
      callback({
        drafts: { findByIdForUpdate: (id) => findDraftByIdForUpdate(client, id) },
        versions: createPublishedVersionRepository(client),
      }),
    );
}
