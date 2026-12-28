import { DraftResponseSchema, type SaveDraftRequest } from '@formpilot/shared';
import { request } from '../utils/request';

export function getDraft(id: string, signal?: AbortSignal) {
  return request(`/api/drafts/${encodeURIComponent(id)}`, DraftResponseSchema, {
    method: 'GET',
    signal,
  });
}

export function saveDraft(id: string, data: SaveDraftRequest, signal?: AbortSignal) {
  return request(`/api/drafts/${encodeURIComponent(id)}`, DraftResponseSchema, {
    method: 'PUT',
    body: JSON.stringify(data),
    signal,
    headers: {
      'Content-Type': 'application/json',
    },
  });
}
