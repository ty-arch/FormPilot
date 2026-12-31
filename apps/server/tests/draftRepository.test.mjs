import { MemoryDraftRepository } from '../src/drafts/memoryDraftRepository.ts';
import { testDraftRepository } from './draftRepository.contract.mjs';

testDraftRepository(() => new MemoryDraftRepository());
