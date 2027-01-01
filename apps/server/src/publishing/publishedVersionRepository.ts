import type { Draft, PublishedVersion } from '@formpilot/shared';

export interface PublishedVersionReader {
  findLatest(formId: string): Promise<PublishedVersion | undefined>;
  findByVersion(formId: string, version: number): Promise<PublishedVersion | undefined>;
  findByDraftVersion(formId: string, draftVersion: number): Promise<PublishedVersion | undefined>;
}

export interface PublishedVersionRepository extends PublishedVersionReader {
  create(draft: Draft, version: number): Promise<PublishedVersion>;
}
