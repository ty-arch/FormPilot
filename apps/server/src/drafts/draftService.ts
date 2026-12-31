import type { Draft, SaveDraftRequest } from '@formpilot/shared';
import type { DraftRepository, SaveDraftResult } from './draftRepository.ts';

export type SaveDraftServiceResult =
  SaveDraftResult | { status: 'fail'; code: 'DRAFT_ID_MISMATCH' };

export function createDraftService(draftRepository: DraftRepository) {
  async function getDraft(id: string): Promise<Draft | undefined> {
    return draftRepository.findById(id);
  }

  async function saveDraft(id: string, input: SaveDraftRequest): Promise<SaveDraftServiceResult> {
    if (id !== input.schema.id) {
      return {
        status: 'fail',
        code: 'DRAFT_ID_MISMATCH',
      };
    }
    return draftRepository.saveIfVersionMatches(input.schema, input.version);
  }
  return { getDraft, saveDraft };
}

export type DraftService = ReturnType<typeof createDraftService>;
