import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { makePack } from '../../test/makePack';
import { AppProvider } from '../state/AppProvider';
import { MemoryDataStore } from '../storage/DataStore';
import { emptyProgress, type Attempt, type ProgressDoc, type Session } from '../storage/docs';
import { App } from './App';

const pack = makePack({ a: 7 }, { questionCount: 7 });
const ids = pack.questions.map((q) => q.id);

async function open(hash: string, progress: Partial<ProgressDoc> = {}) {
  const store = new MemoryDataStore();
  await store.write('progress', { ...emptyProgress(), ...progress });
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
  window.location.hash = '';
});

describe('mock exam in progress', () => {
  it('has no flag button or feedback; the timer hides on tap; Submit lists what is left', async () => {
    const store = await open('#/mock');
    fireEvent.click(screen.getByRole('button', { name: 'Start mock exam' }));
    await screen.findByTestId('mock-position');
    expect(screen.queryByRole('button', { name: /Flag/ })).toBeNull();
    fireEvent.keyDown(window, { key: 'f' });
    expect(screen.queryByRole('dialog')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Hide timer' }));
    expect(screen.queryByTestId('timer')).toBeNull();
    await waitFor(async () => expect(((await store.read('progress')) as ProgressDoc).activeMock?.hideTimer).toBe(true));
    fireEvent.click(screen.getByRole('button', { name: 'Show timer' }));
    expect(screen.getByTestId('timer')).toBeTruthy();

    fireEvent.keyDown(window, { key: 'a' });
    fireEvent.keyDown(window, { key: 'm' });
    fireEvent.click(screen.getByRole('button', { name: 'Submit exam…' }));
    const confirm = screen.getByTestId('submit-confirm');
    expect(confirm.textContent).toContain('Unanswered: 2, 3, 4, 5, 6, 7');
    expect(confirm.textContent).toContain('Marked: 1');
  });
});

describe('mock results', () => {
  const session = (id: string, day: string): Session => ({
    id, mode: 'mock', packId: pack.packId, label: 'Mock exam', startedAt: `${day}T10:00:00.000Z`, endedAt: `${day}T10:12:00.000Z`, questionIds: ids, marked: [], timeLimitMinutes: 50,
  });
  const attempts = (sessionId: string, right: number): Attempt[] =>
    ids.map((id, i) => ({ id: `${sessionId}|${id}`, questionId: id, packId: pack.packId, sessionId, mode: 'mock', chosen: ['A'], correct: i < right, at: '2026-11-02T10:12:00.000Z', ms: 1 }));

  it('shows the score, the change since last time, and missed answers first', async () => {
    await open('#/mock/results/m2', { sessions: [session('m1', '2026-11-01'), session('m2', '2026-11-02')], attempts: [...attempts('m1', 2), ...attempts('m2', 5)] });
    expect(screen.getByTestId('mock-score').textContent).toBe('5 of 7 correct · 12 min');
    expect(screen.getByTestId('score-change').textContent).toBe('+42 points since last attempt');
    expect(within(screen.getByTestId('missed-most')).getByRole('link', { name: 'Drill these' }).getAttribute('href')).toBe('#/drill?topics=a-t');
    // Questions 6 and 7 were missed, so they lead; the rest follow behind "See all".
    const numbers = () => [...document.querySelectorAll('summary strong')].map((e) => e.textContent);
    expect(numbers()).toEqual(['6', '7', '1', '2', '3']);
    fireEvent.click(screen.getByRole('button', { name: 'See all 7 ›' }));
    expect(numbers()).toHaveLength(7);
  });
});
