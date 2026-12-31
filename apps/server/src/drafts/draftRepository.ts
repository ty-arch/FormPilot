import type { Draft, FormSchema } from '@formpilot/shared';

export type SaveDraftResult =
  | { status: 'success'; type: 'CREATE' | 'UPDATE'; draft: Draft }
  | { status: 'fail'; code: 'DRAFT_NOT_FOUND' }
  | { status: 'fail'; code: 'DRAFT_VERSION_CONFLICT'; currentVersion: number };

export interface DraftRepository {
  findById(id: string): Promise<Draft | undefined>;
  saveIfVersionMatches(schema: FormSchema, expectedVersion: number): Promise<SaveDraftResult>;
}
