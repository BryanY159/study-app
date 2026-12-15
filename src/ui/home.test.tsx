import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { attempt, makePack } from '../../test/makePack';
import type { Pack } from '../pack/schema';
import { AppProvider } from '../state/AppProvider';
import { MemoryDataStore } from '../storage/DataStore';
import { emptyProgress, type ProgressDoc, type Session } from '../storage/docs';
import { App } from './App';

const NOW = new Date(2026, 10, 17, 12);

async function open(pack: Pack, progress: Partial<ProgressDoc> = {}, hash = '#/') {
  const store = new MemoryDataStore();
  await store.write('progress', { ...emptyProgress(), ...progress });
  window.location.hash = hash;
  render(
    <AppProvider store={store} bundledPacks={[pack]} loadImported={async () => []} saveImported={async () => {}} now={() => NOW}>
      <App />
    </AppProvider>,
  );
  await screen.findByRole('main');
  return store;
}

beforeEach(() => window.localStorage.clear());
afterEach(() => {
  cleanup();
  window.location.hash = '';
});

const answer = (questionId: string, correct: boolean, n: number) => ({ ...attempt(questionId, correct), id: `x${n}`, sessionId: 's1', chosen: ['A'] });
const session = (over: Partial<Session> = {}): Session => ({
  id: 's1', mode: 'drill', packId: 'test-pack', label: 'Drill', startedAt: new Date(2026, 10, 16, 9).toISOString(),
  endedAt: new Date(2026, 10, 16, 10).toISOString(), questionIds: [], marked: [], timeLimitMinutes: null, ...over,
});
const grouped = () => makePack({ alpha: 4, beta: 4 }, { moduleGroups: [{ id: 'g1', name: 'Exam One', moduleIds: ['alpha', 'beta'] }] });
// alpha: 1 of 3 right (weak). beta: 1 of 1 right (too few answers to be a weak spot).
const attempts = [answer('q-alpha-0001', false, 1), answer('q-alpha-0002', false, 2), answer('q-alpha-0003', true, 3), answer('q-beta-0001', true, 4)];

describe('Home', () => {
  it('has no start buttons; shows the goal (no zero streak) and empty mastery map before any answer', async () => {
    await open(makePack({ a: 2, b: 2 }));
    expect(screen.queryByRole('link', { name: /Start|Take a mock/ })).toBeNull();
    expect(screen.getByTestId('goal').textContent).toContain('0/20');
    expect(screen.queryByTestId('streak')).toBeNull();
    expect(screen.queryByTestId('last-session')).toBeNull();
    expect(screen.queryByTestId('topics')).toBeNull();
    expect(within(screen.getByTestId('mastery')).getByRole('button', { name: 'a topic: not yet' })).toBeTruthy();
  });

  it('shows yesterday’s session with its misses, and Retry drills exactly those', async () => {
    const store = await open(grouped(), { attempts, sessions: [session()] });
    const recap = screen.getByTestId('last-session');
    expect(recap.textContent).toContain('Last session · yesterday');
    expect(recap.textContent).toContain('2 of 4 correct · missed 2 on alpha topic');
    expect(screen.getByTestId('streak').textContent).toBe('1-day streak');
    fireEvent.click(within(recap).getByRole('button', { name: 'Retry 2' }));
    await screen.findByTestId('drill-position');
    await waitFor(async () => {
      const p = (await store.read('progress')) as ProgressDoc;
      expect(p.sessions[1].questionIds).toEqual(['q-alpha-0001', 'q-alpha-0002']);
    });
  });

  it('weak spots need 3 answers; a row drills that topic', async () => {
    const store = await open(grouped(), { attempts, sessions: [session()] });
    const rows = within(screen.getByTestId('topics')).getAllByTestId('topic-row');
    expect(rows.map((r) => r.textContent)).toEqual(['alpha topic33%›']);
    fireEvent.click(rows[0]);
    await screen.findByTestId('drill-position');
    await waitFor(async () => {
      const p = (await store.read('progress')) as ProgressDoc;
      expect(p.sessions[1].questionIds.every((id) => id.startsWith('q-alpha'))).toBe(true);
    });
  });

  it('All progress: group total, modules that open and remember it, and the history', async () => {
    await open(grouped(), { attempts, sessions: [session()] }, '#/progress');
    const group = screen.getByTestId('progress-group');
    expect(group.textContent).toContain('Exam One · 50%');
    expect(group.textContent).toContain('4 of 8 seen');
    const alpha = within(group).getByRole('button', { name: /^ALPHA/ });
    expect(screen.queryByTestId('progress-topic')).toBeNull();
    fireEvent.click(alpha);
    expect(screen.getByRole('button', { name: 'alpha topic: 33%' }).textContent).toContain('3 of 4');
    expect(window.localStorage.getItem('study-ui:tree:progress:test-pack')).toBe('["alpha"]');
    expect(screen.getAllByTestId('session-row')).toHaveLength(1);
  });
});

describe('Mastery map', () => {
  it('a module folds away from its name, and the pack remembers it', async () => {
    await open(grouped(), { attempts, sessions: [session()] });
    const map = () => screen.getByTestId('mastery');
    const alpha = () => within(map()).getByRole('button', { name: 'ALPHA' });
    expect(alpha().getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(alpha());
    expect(within(map()).queryByRole('button', { name: /^alpha topic/ })).toBeNull();
    expect(within(map()).getByRole('button', { name: /^beta topic/ })).toBeTruthy();
    expect(window.localStorage.getItem('study-ui:tree:mastery-folded:test-pack')).toBe('["alpha"]');
    cleanup();
    await open(grouped());
    expect(alpha().getAttribute('aria-expanded')).toBe('false');
  });

  it('a square names its topic and score on hover or focus, and drills it', async () => {
    await open(grouped(), { attempts, sessions: [session()] });
    const square = within(screen.getByTestId('mastery')).getByRole('button', { name: 'alpha topic: 33%' });
    expect(square.textContent).toBe('');
    fireEvent.focus(square);
    expect(document.querySelector('.tooltip')?.textContent).toBe('alpha topic: 33%');
    fireEvent.blur(square);
    expect(document.querySelector('.tooltip')).toBeNull();
    fireEvent.mouseEnter(square);
    expect(document.querySelector('.tooltip')).toBeTruthy();
    fireEvent.click(square);
    await screen.findByTestId('drill-position');
  });
});
