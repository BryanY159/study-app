import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { attempt, makePack } from '../../test/makePack';
import { AppProvider } from '../state/AppProvider';
import { MemoryDataStore } from '../storage/DataStore';
import { emptyFlags, emptyProgress, type ProgressDoc, type Session } from '../storage/docs';
import { App } from './App';

const pack = makePack({ a: 4, b: 2 }, { questionCount: 3 });
const answer = (questionId: string, correct: boolean, n: number, sessionId = 's1') => ({ ...attempt(questionId, correct), id: `x${n}`, sessionId, chosen: ['A'] });
const mock = (id: string): Session => ({ id, mode: 'mock', packId: 'test-pack', label: 'Mock exam', startedAt: '2026-11-01T10:00:00Z', endedAt: '2026-11-01T11:00:00Z', questionIds: [], marked: [], timeLimitMinutes: 50 });

async function open(hash: string, progress: Partial<ProgressDoc> = {}) {
  const store = new MemoryDataStore();
  await store.write('progress', { ...emptyProgress(), ...progress });
  await store.write('flags', { ...emptyFlags(), flags: [{ id: 'f1', packId: 'test-pack', packVersion: 1, itemType: 'question', questionId: 'q-b-0002', reason: 'other', comment: '', mode: 'drill', source: 'user', createdAt: '2026-11-01T00:00:00Z', updatedAt: '' }] });
  window.location.hash = hash;
  render(
    <AppProvider store={store} bundledPacks={[pack]} loadImported={async () => []} saveImported={async () => {}}>
      <App />
    </AppProvider>,
  );
  await screen.findByRole('main');
  return store;
}

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  window.location.hash = '';
});

const drilled = async (store: MemoryDataStore) => {
  await screen.findByTestId('drill-position');
  let ids: string[] = [];
  await waitFor(async () => {
    const s = ((await store.read('progress')) as ProgressDoc).sessions.at(-1)!;
    expect(s.mode).toBe('drill');
    ids = s.questionIds;
  });
  return ids.sort();
};

describe('Practice: quick start', () => {
  const attempts = [answer('q-a-0001', false, 1), answer('q-a-0002', false, 2), answer('q-a-0003', true, 3)];

  it('counts each tile', async () => {
    await open('#/drill', { attempts });
    const text = (id: string) => screen.getByTestId(`quick-${id}`).textContent;
    expect([text('weak'), text('unseen'), text('missed'), text('flagged')]).toEqual(['Weak spots1 under 60%', 'Not seen yet3', 'Missed2', 'Flagged1']);
  });

  it('Missed drills the missed questions', async () => {
    const store = await open('#/drill', { attempts });
    fireEvent.click(screen.getByTestId('quick-missed'));
    expect(await drilled(store)).toEqual(['q-a-0001', 'q-a-0002']);
  });

  it('Flagged drills the flagged questions', async () => {
    const store = await open('#/drill');
    fireEvent.click(screen.getByTestId('quick-flagged'));
    expect(await drilled(store)).toEqual(['q-b-0002']);
  });
});

describe('Practice: mock exam', () => {
  it('shows the last and best scores', async () => {
    await open('#/mock', {
      sessions: [mock('m1'), mock('m2')],
      attempts: [answer('q-a-0001', true, 1, 'm1'), answer('q-a-0002', true, 2, 'm1'), answer('q-a-0001', true, 3, 'm2'), answer('q-a-0002', false, 4, 'm2')],
    });
    expect(screen.getByTestId('mock-last').textContent).toBe('Last attempt50%');
    expect(screen.getByTestId('mock-best').textContent).toBe('Best100%');
  });

  it('unchecking the timer hides the countdown; the exam is still timed', async () => {
    const store = await open('#/mock');
    fireEvent.click(screen.getByRole('checkbox', { name: /timer/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Start mock exam' }));
    await screen.findByTestId('mock-position');
    expect(screen.queryByTestId('timer')).toBeNull();
    await waitFor(async () => expect(((await store.read('progress')) as ProgressDoc).activeMock).toMatchObject({ hideTimer: true, timeLimitMinutes: pack.examBlueprint.timeLimitMinutes }));
  });
});
