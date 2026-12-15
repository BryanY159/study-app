import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { attempt, makePack } from '../../test/makePack';
import { AppProvider } from '../state/AppProvider';
import { MemoryDataStore } from '../storage/DataStore';
import { emptyCards, emptyProgress, type CardsDoc, type ProgressDoc } from '../storage/docs';
import { mergeCardsForSync, mergeProgressForSync } from '../storage/sync';
import { App } from './App';

const a = makePack({ a: 3 });
const b = { ...makePack({ b: 2 }), packId: 'perf-pack', title: 'Second pack' };

const before = '2026-11-01T10:00:00.000Z';
const progressBefore = (): ProgressDoc => ({
  ...emptyProgress(),
  attempts: [
    { ...attempt('q-a-0001', true), id: 'x1', packId: a.packId, at: before },
    { ...attempt('q-b-0001', true), id: 'x2', packId: b.packId, at: before },
  ],
});
const cardsBefore = (): CardsDoc => ({
  ...emptyCards(),
  states: { [`${a.packId}|c1`]: { box: 3, dueDate: '2026-11-05', lastReviewedAt: before, updatedAt: before }, [`${b.packId}|c1`]: { box: 2, dueDate: '2026-11-05', lastReviewedAt: before, updatedAt: before } },
  reviews: [{ id: 'r1', cardKey: `${a.packId}|c1`, rating: 'got-it', at: before, device: '', cram: false }],
});

async function open() {
  const store = new MemoryDataStore();
  await store.write('progress', progressBefore());
  await store.write('cards', cardsBefore());
  const removeImported = vi.fn(async () => {});
  window.location.hash = '#/packs';
  render(
    <AppProvider store={store} bundledPacks={[a, b]} loadImported={async () => []} saveImported={async () => {}} removeImported={removeImported}>
      <App />
    </AppProvider>,
  );
  await screen.findByRole('heading', { name: 'Manage packs' });
  return { store, removeImported };
}

const menu = (index: number, item: string) => {
  const card = screen.getAllByTestId('pack-card')[index];
  fireEvent.click(within(card).getByRole('button', { name: /^Actions for/ }));
  fireEvent.click(within(card).getByRole('button', { name: item }));
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  window.location.hash = '';
});

describe('Manage packs', () => {
  it('Reset progress deletes that pack’s answers and card boxes, and a merge does not bring them back', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const { store } = await open();
    menu(0, 'Reset progress');
    await waitFor(async () => expect(((await store.read('progress')) as ProgressDoc).attempts.map((x) => x.id)).toEqual(['x2']));
    const progress = (await store.read('progress')) as ProgressDoc;
    const cards = (await store.read('cards')) as CardsDoc;
    expect(Object.keys(cards.states)).toEqual([`${b.packId}|c1`]);
    expect(cards.reviews).toEqual([]);

    // Another device still has the old data.
    expect(mergeProgressForSync(progress, progressBefore()).attempts.map((x) => x.id)).toEqual(['x2']);
    expect(Object.keys(mergeCardsForSync(cards, cardsBefore()).states)).toEqual([`${b.packId}|c1`]);
    // Anything answered after the reset is kept.
    const later = { ...progressBefore(), attempts: [{ ...attempt('q-a-0002', true), id: 'x3', packId: a.packId, at: '2099-01-01T00:00:00.000Z' }] };
    expect(mergeProgressForSync(progress, later).attempts.map((x) => x.id)).toEqual(['x2', 'x3']);
  });

  it('Remove pack takes it off the device and keeps progress; Cancel does nothing', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const { store, removeImported } = await open();
    menu(1, 'Remove pack');
    expect(removeImported).not.toHaveBeenCalled();
    confirm.mockReturnValue(true);
    menu(1, 'Remove pack');
    await waitFor(() => expect(screen.getAllByTestId('pack-card')).toHaveLength(1));
    expect(removeImported).toHaveBeenCalledWith('perf-pack');
    expect(((await store.read('progress')) as ProgressDoc).attempts).toHaveLength(2);
  });
});
