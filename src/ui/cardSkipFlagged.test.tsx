import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import fixture from '../../test/fixtures/sample-pack.json';
import { parsePack } from '../pack/checks';
import type { Pack } from '../pack/schema';
import { AppProvider, useApp } from '../state/AppProvider';
import { MemoryDataStore } from '../storage/DataStore';
import { cardKey, emptyCards, emptyFlags, type CardsDoc, type Flag } from '../storage/docs';
import { App } from './App';

// "Skip flagged" on the Cards tab. The Orrin fixture has 10 cards; c-gamma-0003 is pre-flagged.

const parsed = parsePack(structuredClone(fixture));
if (!parsed.ok) throw new Error('fixture');
const pack: Pack = parsed.pack;
const NOW = new Date('2026-11-17T10:00:00');

const flag: Flag = { id: 'f1', packId: 'sample-orrin', packVersion: 1, itemType: 'card', questionId: 'c-alpha-0001', reason: 'typo', comment: '', mode: 'review', source: 'user', createdAt: NOW.toISOString(), updatedAt: NOW.toISOString() };
const dueState = { box: 2, dueDate: '2026-11-17', lastReviewedAt: 'x', updatedAt: 'x' };

async function setup(hash = '#/cards') {
  const store = new MemoryDataStore();
  await store.write('flags', { ...emptyFlags(), flags: [flag] });
  await store.write('cards', { ...emptyCards(), states: { [cardKey('sample-orrin', 'c-alpha-0001')]: dueState } });
  window.location.hash = hash;
  let api: ReturnType<typeof useApp> | null = null;
  const Spy = () => {
    api = useApp();
    return null;
  };
  render(
    <AppProvider store={store} bundledPacks={[pack]} loadImported={async () => []} saveImported={async () => {}} now={() => NOW}>
      <App />
      <Spy />
    </AppProvider>,
  );
  await screen.findByTestId('start-cards');
  return { store, api: () => api! };
}

const skip = () => screen.getByRole('switch', { name: 'Skip flagged' });
const badge = () => within(screen.getByTestId('sidebar')).getByRole('link', { name: /^Cards/ });

describe('Cards: Skip flagged', () => {
  afterEach(() => {
    cleanup();
    window.location.hash = '';
  });

  it('leaves flagged cards out of the counts, the badge and both session starts', async () => {
    const { store, api } = await setup();
    await waitFor(() => expect(screen.getByTestId('start-cards')).toHaveTextContent('Start review · 10 cards'));
    expect(screen.getByTestId('due-card')).toHaveTextContent('Due today: 1 card');
    expect(badge()).toHaveTextContent('10');

    fireEvent.click(skip());
    expect(skip()).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByTestId('due-card')).toHaveTextContent('Due today: 0 cards');
    expect(screen.getByTestId('start-cards')).toHaveTextContent('Start review · 8 cards'); // the due one and the pre-flag are out
    expect(screen.getByTestId('study-all')).toHaveTextContent('Study all 8 cards');
    expect(badge()).toHaveTextContent('8');
    fireEvent.click(screen.getByTestId('study-all'));
    await screen.findByTestId('flashcard');
    expect(api().cardRun!.queue).toHaveLength(8);
    expect(api().cardRun!.queue).not.toContain('c-alpha-0001');
    expect(api().progress.settings.hideFlagged).toBe(true); // the setting Drill uses

    // The flagged card keeps its box and due date.
    expect(((await store.read('cards')) as CardsDoc).states[cardKey('sample-orrin', 'c-alpha-0001')]).toMatchObject(dueState);
  });

  it('the card boxes still count a skipped card, and turning the switch off brings it back', async () => {
    await setup();
    fireEvent.click(skip());
    expect(screen.getByLabelText('Box 2: 1 card')).toBeInTheDocument();
    fireEvent.click(skip());
    expect(screen.getByTestId('due-card')).toHaveTextContent('Due today: 1 card');
  });

  it('a related-cards link shows its cards even when they are flagged', async () => {
    const { api } = await setup('#/cards?ids=c-alpha-0001');
    api().updateSettings({ hideFlagged: true });
    await waitFor(() => expect(api().progress.settings.hideFlagged).toBe(true));
    expect(screen.getByTestId('due-card')).toHaveTextContent('Related: 1 card');
    expect(screen.getByTestId('start-cards')).toHaveTextContent('Start review · 1 card');
    expect(screen.queryByRole('switch')).toBeNull();
  });
});
