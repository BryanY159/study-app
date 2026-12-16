import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import fixture from '../../test/fixtures/sample-pack.json';
import { attempt, makePack } from '../../test/makePack';
import { parsePack } from '../pack/checks';
import type { Pack } from '../pack/schema';
import { AppProvider } from '../state/AppProvider';
import { MemoryDataStore } from '../storage/DataStore';
import { emptyFlags, emptyProgress, type Attempt, type ProgressDoc } from '../storage/docs';
import { App } from './App';

// Orrin: 16 questions, two from the study bank. "First season" = Glowroots + Skyvines (12), "Second season" = Ember moss (4).
const parsed = parsePack(structuredClone(fixture));
if (!parsed.ok) throw new Error('fixture');
const orrin: Pack = parsed.pack;
const big = makePack({ a: 30, b: 20 });

interface Options {
  pack?: Pack;
  attempts?: Attempt[];
  flagged?: string[];
  store?: MemoryDataStore;
}

async function open(hash: string, { pack = big, attempts = [], flagged = [], store = new MemoryDataStore() }: Options = {}) {
  if (attempts.length) await store.write('progress', { ...emptyProgress(), attempts });
  if (flagged.length) {
    await store.write('flags', {
      ...emptyFlags(),
      flags: flagged.map((questionId, i) => ({ id: `f${i}`, packId: pack.packId, packVersion: 1, itemType: 'question', questionId, reason: 'other', comment: '', mode: 'drill', source: 'user', createdAt: '2026-11-01T00:00:00Z', updatedAt: '' })),
    });
  }
  window.location.hash = hash;
  render(
    <AppProvider store={store} bundledPacks={[pack]} loadImported={async () => []} saveImported={async () => {}}>
      <App />
    </AppProvider>,
  );
  await screen.findByTestId('topics-row');
  return store;
}

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  window.location.hash = '';
});

const startButton = () => screen.getByRole('button', { name: /^Start drill/ }) as HTMLButtonElement;
const chip = (name: RegExp) => within(screen.getByRole('radiogroup', { name: 'Which ones' })).getByRole('radio', { name }) as HTMLInputElement;
const preset = (name: string | RegExp) => within(screen.getByRole('radiogroup', { name: 'How many' })).getByRole('radio', { name }) as HTMLInputElement;
const other = () => screen.getByRole('textbox', { name: 'Other number of questions' }) as HTMLInputElement;
const openSheet = () => fireEvent.click(screen.getByTestId('topics-row'));
const box = (name: string | RegExp) => screen.getByRole('checkbox', { name }) as HTMLInputElement;

describe('drill setup: topics', () => {
  it('shows one row; the sheet holds the tree, All, None and Done with the count', async () => {
    await open('#/drill', { pack: orrin });
    expect(screen.getByTestId('topics-row').textContent).toBe('TopicsAll topics16 questions');
    expect(screen.queryByTestId('topic-tree')).toBeNull();
    openSheet();
    const sheet = screen.getByRole('dialog', { name: 'Topics' });
    expect(within(sheet).getByLabelText('12 questions')).toBeTruthy();
    fireEvent.click(box('First season'));
    expect(screen.getByTestId('topics-row').textContent).toContain('4 questions');
    fireEvent.click(within(sheet).getByRole('button', { name: 'None' }));
    expect(within(sheet).getByRole('button', { name: 'Done · 0 questions' })).toBeTruthy();
    fireEvent.click(within(sheet).getByRole('button', { name: 'All' }));
    fireEvent.click(within(sheet).getByRole('button', { name: 'Done · 16 questions' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(screen.getByTestId('topics-row'));
  });

  it('a partly ticked parent is mixed, and Start is disabled with nothing ticked', async () => {
    await open('#/drill', { pack: orrin });
    openSheet();
    fireEvent.click(screen.getByTestId('tree-expand-all'));
    fireEvent.click(box('Glowroot anatomy'));
    expect(box('Glowroots').indeterminate).toBe(true);
    expect(box('First season').indeterminate).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'None' }));
    expect(startButton().disabled).toBe(true);
  });

  it('keeps Tab inside the sheet and closes on Escape', async () => {
    const user = userEvent.setup();
    await open('#/drill', { pack: orrin });
    openSheet();
    const sheet = screen.getByRole('dialog');
    for (let i = 0; i < 12; i++) {
      await user.tab();
      expect(sheet.contains(document.activeElement)).toBe(true);
    }
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('a link to a topic selects only it', async () => {
    await open('#/drill?topics=beta-skyvine-growth', { pack: orrin });
    expect(screen.getByTestId('topics-row').textContent).toContain('1 of ');
    openSheet();
    expect(box('Skyvine growth').checked).toBe(true);
    expect(box('Skyvine signalling').checked).toBe(false);
  });
});

describe('drill setup: which ones', () => {
  const attempts = [attempt('q-a-0001', false), attempt('q-a-0002', true)].map((a, i) => ({ ...a, id: `x${i}` }));

  it('counts inside the topics, disables empty chips and falls back to All', async () => {
    await open('#/drill', { attempts, flagged: ['q-b-0001'] });
    expect(['All', 'Not seen', 'Missed', 'Weak', 'Flagged'].map((n) => chip(new RegExp(`^${n}`)).labels![0].textContent)).toEqual(['All 50', 'Not seen 48', 'Missed 1', 'Weak 0', 'Flagged 1']);
    expect(chip(/^Weak/).disabled).toBe(true);
    fireEvent.click(chip(/^Missed/));
    openSheet();
    fireEvent.click(box('A')); // only module B is left: nothing missed there
    fireEvent.click(screen.getByRole('button', { name: /^Done/ }));
    expect(chip(/^All/).checked).toBe(true);
    expect(chip(/^Missed/).disabled).toBe(true);
  });

  it('Skip flagged changes the counts and is hidden while Flagged is chosen', async () => {
    await open('#/drill', { flagged: ['q-b-0001'] });
    const skip = () => screen.queryByRole('switch', { name: 'Skip flagged' });
    expect(chip(/^All/).labels![0].textContent).toBe('All 50');
    fireEvent.click(skip()!);
    expect(chip(/^All/).labels![0].textContent).toBe('All 49');
    fireEvent.click(chip(/^Flagged/));
    expect(skip()).toBeNull();
    expect(startButton().textContent).toBe('Start drill · 1 question');
  });

  it('a featured source adds its own chips, which narrow every count', async () => {
    await open('#/drill', { pack: orrin });
    fireEvent.click(screen.getByRole('radio', { name: 'Study bank' }));
    expect(chip(/^All/).labels![0].textContent).toBe('All 2');
    expect(screen.getByTestId('topics-row').textContent).toContain('2 questions');
    expect(startButton().textContent).toBe('Start drill · 2 questions');
  });

  it('an older ?filter=bank link means the study bank, all of it', async () => {
    await open('#/drill?filter=bank', { pack: orrin });
    expect((screen.getByRole('radio', { name: 'Study bank' }) as HTMLInputElement).checked).toBe(true);
    expect(chip(/^All/).checked).toBe(true);
  });

  it('a pack without a featured source has no source chips', async () => {
    await open('#/drill');
    expect(screen.queryByRole('radiogroup', { name: 'Questions from' })).toBeNull();
  });
});

describe('drill setup: how many', () => {
  it('starts at 20, disables presets over the pool, and uses All under 20', async () => {
    await open('#/drill', { pack: orrin });
    expect([preset('10'), preset('20'), preset('40')].map((p) => p.disabled)).toEqual([false, true, true]);
    expect(preset('All 16').checked).toBe(true);
    cleanup();
    await open('#/drill');
    expect(preset('20').checked).toBe(true);
    expect(startButton().textContent).toBe('Start drill · 20 questions');
  });

  it('a typed number deselects the presets; a preset clears it', async () => {
    await open('#/drill');
    fireEvent.change(other(), { target: { value: '7' } });
    expect(preset('20').checked).toBe(false);
    expect(other().className).toContain('on');
    expect(startButton().textContent).toBe('Start drill · 7 questions');
    fireEvent.blur(other());
    fireEvent.click(preset('10'));
    expect(other().value).toBe('');
    expect(preset('10').checked).toBe(true);
  });

  it('clamps to the pool on blur, and an empty or invalid entry goes back to the preset', async () => {
    await open('#/drill');
    fireEvent.click(preset('10'));
    fireEvent.change(other(), { target: { value: '500' } });
    fireEvent.blur(other());
    expect(other().value).toBe('50');
    for (const bad of ['', 'abc']) {
      fireEvent.change(other(), { target: { value: '5' } });
      fireEvent.change(other(), { target: { value: bad } });
      fireEvent.blur(other());
      expect(other().value).toBe('');
      expect(preset('10').checked).toBe(true);
    }
  });

  it('remembers topics, chip and number for this pack, and starts that many', async () => {
    const store = await open('#/drill', { attempts: [{ ...attempt('q-b-0001', true), id: 'x1' }] });
    openSheet();
    fireEvent.click(box('A'));
    fireEvent.click(screen.getByRole('button', { name: /^Done/ }));
    fireEvent.click(chip(/^Not seen/));
    fireEvent.change(other(), { target: { value: '3' } });
    fireEvent.blur(other());
    cleanup();

    await open('#/drill', { store });
    expect(screen.getByTestId('topics-row').textContent).toContain('1 of 2 topics');
    expect(chip(/^Not seen/).checked).toBe(true);
    expect(other().value).toBe('3');
    fireEvent.click(startButton());
    await screen.findByTestId('drill-position');
    await waitFor(async () => {
      const ids = ((await store.read('progress')) as ProgressDoc).sessions.at(-1)!.questionIds;
      expect(ids).toHaveLength(3);
      expect(ids.every((id) => id.startsWith('q-b-') && id !== 'q-b-0001')).toBe(true);
    });
  });
});
