// Builds test/fixtures/sample-pack.v2-3-sync.json: a sync file as v2.3.1 exported it
// (format 3, flags doc v2 with the "office-hours" reason), for answers to the invented Orrin pack.
// Regenerate with:  npx tsx test/makeV23Sync.ts
// (upgradeV2.test.ts checks the committed file still equals this output.)

import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const at = (minute: number) => `2026-11-20T10:${String(minute).padStart(2, '0')}:00.000Z`;

const attempt = (n: number, questionId: string, sessionId: string, mode: 'drill' | 'mock', correct: boolean) => ({
  id: `v23-att-${n}`,
  questionId,
  packId: 'sample-orrin',
  sessionId,
  mode,
  chosen: ['A'],
  correct,
  at: at(n),
  ms: 1500,
});

const flag = (id: string, over: Record<string, unknown>) => ({
  id,
  packId: 'sample-orrin',
  packVersion: 1,
  itemType: 'question',
  questionId: 'q-alpha-0001',
  reason: 'office-hours',
  comment: '',
  mode: 'drill',
  source: 'user',
  createdAt: at(10),
  updatedAt: at(10),
  ...over,
});

const cardState = (box: number, minute: number) => ({ box, dueDate: '2026-11-25', lastReviewedAt: at(minute), updatedAt: at(minute) });

export function makeV23Sync(): Record<string, unknown> {
  return {
    kind: 'studyapp-sync',
    formatVersion: 3,
    appVersion: '2.3.1',
    device: 'Laptop',
    createdAt: at(30),
    progress: {
      schemaVersion: 1,
      updatedAt: at(29),
      restoredAt: '',
      attempts: [
        attempt(1, 'q-alpha-0001', 'v23-drill', 'drill', true),
        attempt(2, 'q-bank-0001', 'v23-drill', 'drill', false),
        attempt(3, 'q-alpha-0002', 'v23-mock', 'mock', true),
      ],
      sessions: [
        { id: 'v23-drill', mode: 'drill', packId: 'sample-orrin', label: 'Drill · Glowroots', startedAt: at(0), endedAt: at(2), questionIds: ['q-alpha-0001', 'q-bank-0001'], marked: [], timeLimitMinutes: null },
        {
          id: 'v23-mock',
          mode: 'mock',
          packId: 'sample-orrin',
          label: 'Mock exam',
          startedAt: at(2),
          endedAt: at(3),
          questionIds: ['q-alpha-0002'],
          marked: [],
          timeLimitMinutes: 50,
          sectionScores: [{ name: 'First season', correct: 1, total: 1 }],
        },
      ],
      activeMock: null,
      settings: { hideFlagged: false, activePackId: 'sample-orrin', newCardsPerDay: 20 },
    },
    flags: {
      schemaVersion: 2,
      updatedAt: at(29),
      restoredAt: '',
      flags: [
        flag('v23-flag-question', { comment: 'Ask about the second option.' }),
        flag('v23-flag-card', { itemType: 'card', questionId: 'c-alpha-0001', mode: 'review', createdAt: at(11), updatedAt: at(11) }),
      ],
      removed: [],
    },
    cards: {
      schemaVersion: 1,
      updatedAt: at(29),
      restoredAt: '',
      states: { 'sample-orrin|c-alpha-0001': cardState(3, 20), 'sample-orrin|c-alpha-0002': cardState(5, 21) },
      reviews: [
        { id: 'v23-rev-1', cardKey: 'sample-orrin|c-alpha-0001', rating: 'got-it', at: at(20), device: 'Laptop', cram: false },
        { id: 'v23-rev-2', cardKey: 'sample-orrin|c-alpha-0002', rating: 'got-it', at: at(21), device: 'Laptop', cram: false },
      ],
      undone: [],
    },
  };
}

export const V23_SYNC_PATH = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'fixtures/sample-pack.v2-3-sync.json');

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  writeFileSync(V23_SYNC_PATH, JSON.stringify(makeV23Sync(), null, 2) + '\n');
  console.log(`wrote ${V23_SYNC_PATH}`);
}
