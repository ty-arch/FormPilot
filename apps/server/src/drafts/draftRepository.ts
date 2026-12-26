import type { Draft, FormSchema } from '@formpilot/shared';

export type SaveDraftResult =
  | { status: 'success'; type: 'CREATE' | 'UPDATE'; draft: Draft }
  | { status: 'fail'; code: 'DRAFT_NOT_FOUND' }
  | { status: 'fail'; code: 'DRAFT_VERSION_CONFLICT'; currentVersion: number };

export class DraftRepository {
  private readonly drafts = new Map<string, Draft>();

  async findById(id: string): Promise<Draft | undefined> {
    const draft = this.drafts.get(id);
    return draft ? structuredClone(draft) : undefined;
  }

  async saveIfVersionMatches(
    schema: FormSchema,
    expectedVersion: number,
  ): Promise<SaveDraftResult> {
    // 调用方已校验路径 ID 和 schema.id 一致，以及版本号合法。
    // TODO 在同一段同步代码中完成 Map 读取、版本比较与写入。
    const cloneSchema = structuredClone(schema);
    const oldDraft = this.drafts.get(cloneSchema.id);
    if (!oldDraft) {
      if (expectedVersion === 0) {
        const newDraft: Draft = {
          schema: cloneSchema,
          version: 1,
          updatedAt: new Date().toISOString(),
        };
        this.drafts.set(cloneSchema.id, newDraft);
        return { status: 'success', type: 'CREATE', draft: structuredClone(newDraft) };
      }
      return { status: 'fail', code: 'DRAFT_NOT_FOUND' };
    }
    if (oldDraft.version !== expectedVersion) {
      return {
        status: 'fail',
        code: 'DRAFT_VERSION_CONFLICT',
        currentVersion: oldDraft.version,
      };
    }

    const newDraft = {
      schema: cloneSchema,
      version: oldDraft.version + 1,
      updatedAt: new Date().toISOString(),
    };
    this.drafts.set(cloneSchema.id, newDraft);
    return { status: 'success', type: 'UPDATE', draft: structuredClone(newDraft) };
  }
}

export const draftRepository = new DraftRepository();
