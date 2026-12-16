import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import fixture from '../../test/fixtures/sample-pack.json';
import { parsePack } from '../pack/checks';
import type { Pack } from '../pack/schema';
import { AppProvider, useApp } from '../state/AppProvider';
import { MemoryDataStore } from '../storage/DataStore';
import { cardKey, emptyCards, type CardsDoc, type FlagsDoc } from '../storage/docs';
import { App } from './App';
import { swipeRating } from './swipe';

const parsed = parsePack(structuredClone(fixture));
if (!parsed.ok) throw new Error('fixture');
const pack: Pack = parsed.pack;
const NOW = new Date('2026-11-17T10:00:00');

describe('swipe recognizer', () => {
  it('left = Again, right = Got it, only after flipping and past the threshold', () => {
    expect(swipeRating(-120, 5, true)).toBe('again');
    expect(swipeRating(120, -5, true)).toBe('got-it');
    expect(swipeRating(120, 0, false)).toBeNull(); // not flipped yet
    expect(swipeRating(60, 0, true)).toBeNull(); // too short
    expect(swipeRating(100, 90, true)).toBeNull(); // mostly vertical (a scroll)
  });
});

function renderAt(hash: string, store = new MemoryDataStore()) {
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
  return { store, api: () => api! };
}

const cardsOfStore = async (s: MemoryDataStore) => ((await s.read('cards')) as CardsDoc | null) ?? emptyCards();

describe('deck setup', () => {
  afterEach(cleanup);

  it('shows due / new / learned per topic; the mode changes the start count; Cram practises everything', async () => {
    const store = new MemoryDataStore();
    // One card due today (box 2), one learned and not due (box 4), the rest new.
    await store.write('cards', {
      ...emptyCards(),
      states: {
        [cardKey('sample-orrin', 'c-alpha-0001')]: { box: 2, dueDate: '2026-11-17', lastReviewedAt: 'x', updatedAt: 'x' },
        [cardKey('sample-orrin', 'c-alpha-0002')]: { box: 4, dueDate: '2026-11-24', lastReviewedAt: 'x', updatedAt: 'x' },
      },
    });
    renderAt('#/cards', store);
    await screen.findByRole('heading', { level: 1, name: 'Flashcards' });
    expect(screen.getByTestId('due-card')).toHaveTextContent('Due today: 1 card');
    expect(screen.getByTestId('start-cards')).toHaveTextContent('Start review · 9 cards'); // 1 due + 8 new
    const add = screen.getByRole('button', { name: 'Fewer: New cards to add' });
    for (let n = 0; n < 8; n++) fireEvent.click(add);
    expect(screen.getByTestId('start-cards')).toHaveTextContent('Start review · 1 card');
    expect(screen.getByTestId('study-all')).toHaveTextContent('Study all 10 cards (ahead of schedule)');
  });

  it('topic and type chips narrow the selection; an empty one turns Start off', async () => {
    renderAt('#/cards');
    await screen.findByTestId('start-cards');
    const types = within(screen.getByRole('group', { name: 'Card types' }));
    fireEvent.click(types.getByRole('button', { name: 'Diagram' }));
    expect(screen.getByTestId('start-cards')).toHaveTextContent('Start review · 1 card');
    expect(types.getByRole('button', { name: 'All' })).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(types.getByRole('button', { name: 'All' }));
    expect(screen.getByTestId('start-cards')).toHaveTextContent('Start review · 10 cards');
    fireEvent.click(within(screen.getByRole('group', { name: 'Topics' })).getAllByRole('button')[1]);
    expect(screen.getByTestId('start-cards')).not.toHaveTextContent('· 10 cards');
  });

  it('the daily new-card limit caps new cards, counting cards first rated today', async () => {
    const store = new MemoryDataStore();
    await store.write('progress', { schemaVersion: 1, updatedAt: '', restoredAt: '', attempts: [], sessions: [], activeMock: null, settings: { hideFlagged: false, activePackId: null, newCardsPerDay: 3 } });
    await store.write('cards', { ...emptyCards(), reviews: [{ id: 'r1', cardKey: cardKey('sample-orrin', 'c-beta-0001'), rating: 'got-it', at: NOW.toISOString(), device: '', cram: false }], states: { [cardKey('sample-orrin', 'c-beta-0001')]: { box: 2, dueDate: '2026-11-18', lastReviewedAt: 'x', updatedAt: 'x' } } });
    renderAt('#/cards', store);
    expect(await screen.findByTestId('start-cards')).toHaveTextContent('Start review · 2 cards'); // 3 a day, 1 already rated
  });
});

describe('card session', () => {
  afterEach(cleanup);

  async function start(mode: 'Due + new' | 'Cram' = 'Due + new') {
    const r = renderAt('#/cards');
    await screen.findByTestId('start-cards');
    fireEvent.click(screen.getByTestId(mode === 'Cram' ? 'study-all' : 'start-cards'));
    await screen.findByTestId('flashcard');
    return r;
  }

  it('flip by key, rate by key and button; each rating is saved with the new box', async () => {
    const { store } = await start();
    expect(screen.getByTestId('card-front')).toBeInTheDocument();
    expect(screen.getByTestId('card-live').textContent).toBe('');
    fireEvent.keyDown(window, { key: '2' }); // ignored before flipping
    expect(screen.getByTestId('card-position')).toHaveTextContent('Card 1 of 10');
    fireEvent.keyDown(window, { key: ' ' });
    expect(await screen.findByTestId('card-back')).toBeInTheDocument();
    expect(screen.getByTestId('card-live').textContent).toMatch(/^Answer: /); // announced to screen readers
    expect(screen.getByRole('button', { name: /Got its*box 2 · tomorrow/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Agains*back to box 1 · tomorrow/ })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: '2' });
    await waitFor(() => expect(screen.getByTestId('card-position')).toHaveTextContent('Card 2 of 10'));
    fireEvent.click(screen.getByRole('button', { name: 'Show answer' }));
    fireEvent.click(await screen.findByRole('button', { name: /^Got it/ }));
    await waitFor(async () => expect((await cardsOfStore(store)).reviews).toHaveLength(2));
    const states = Object.values((await cardsOfStore(store)).states);
    expect(states.map((s) => [s.box, s.dueDate])).toEqual([
      [2, '2026-11-18'],
      [2, '2026-11-18'],
    ]);
  });

  it('Again brings the card back after 3 other cards', async () => {
    await start();
    const front = () => screen.getByTestId('card-front').querySelector('.card-front-text')!.textContent;
    const first = front();
    fireEvent.keyDown(window, { key: 'Enter' });
    fireEvent.keyDown(window, { key: '1' }); // Again
    await waitFor(() => expect(screen.getByTestId('card-position')).toHaveTextContent('Card 2 of 11')); // re-queued: one more card
    const seen: (string | null)[] = [];
    for (let i = 0; i < 3; i++) {
      seen.push(front());
      fireEvent.keyDown(window, { key: ' ' });
      fireEvent.keyDown(window, { key: '2' });
    }
    expect(seen).not.toContain(first);
    expect(front()).toBe(first); // fifth card shown = the one rated Again
  });

  it('Undo restores the card state and removes the review (until the next rating)', async () => {
    const { store } = await start();
    fireEvent.keyDown(window, { key: ' ' });
    fireEvent.keyDown(window, { key: '2' });
    await waitFor(async () => expect((await cardsOfStore(store)).reviews).toHaveLength(1));
    fireEvent.click(screen.getByTestId('undo'));
    await waitFor(() => expect(screen.getByTestId('card-position')).toHaveTextContent('Card 1 of 10'));
    expect(screen.getByTestId('card-back')).toBeInTheDocument(); // back on the flipped card
    await waitFor(async () => {
      const c = await cardsOfStore(store);
      expect(c.reviews).toEqual([]);
      expect(c.undone).toHaveLength(1);
      expect(Object.values(c.states).every((s) => s.fresh)).toBe(true); // it was new: new again
    });
    expect(screen.queryByTestId('undo')).toBeNull();
  });

  const rate = (key: '1' | '2') => {
    fireEvent.keyDown(window, { key: ' ' });
    fireEvent.keyDown(window, { key });
  };
  /** Shrink the session to its first card, so the retries are all of that card. */
  const oneCard = (api: () => ReturnType<typeof useApp>) => act(() => api().setCardRun({ ...api().cardRun!, queue: api().cardRun!.queue.slice(0, 1) }));

  it('a miss stays in box 1, due tomorrow, whatever the retries say; the session ends after two returns', async () => {
    const { store, api } = await start();
    oneCard(api);
    rate('1');
    await waitFor(() => expect(screen.getByTestId('card-position')).toHaveTextContent('Card 2 of 2'));
    fireEvent.keyDown(window, { key: ' ' });
    expect(screen.getByRole('button', { name: /Got it\s*box 1 · tomorrow/ })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: '1' });
    await waitFor(() => expect(screen.getByTestId('card-position')).toHaveTextContent('Card 3 of 3'));
    rate('1'); // the third miss is not queued again
    expect(await screen.findByTestId('card-summary')).toBeInTheDocument();
    await waitFor(async () => expect((await cardsOfStore(store)).reviews).toHaveLength(3));
    expect(Object.values((await cardsOfStore(store)).states).map((s) => [s.box, s.dueDate])).toEqual([[1, '2026-11-18']]);
  });

  it('a correct retry does not promote, and Undo walks back a retry and then the first miss', async () => {
    const { store, api } = await start();
    oneCard(api);
    const saved = async () => Object.values((await cardsOfStore(store)).states);
    rate('1');
    await waitFor(async () => expect(await saved()).toHaveLength(1));
    const missed = (await saved())[0];
    fireEvent.click(screen.getByTestId('undo'));
    await waitFor(async () => expect((await saved())[0].fresh).toBe(true)); // the first miss is reversed
    fireEvent.keyDown(window, { key: '1' }); // the card is still flipped
    await waitFor(() => expect(screen.getByTestId('card-position')).toHaveTextContent('Card 2 of 2'));
    rate('2');
    await screen.findByTestId('card-summary');
    await waitFor(async () => expect((await cardsOfStore(store)).reviews).toHaveLength(2));
    expect((await saved())[0]).toMatchObject({ box: missed.box, dueDate: missed.dueDate });
  });

  it('Undo of a retry only removes that review', async () => {
    const { store, api } = await start();
    act(() => api().setCardRun({ ...api().cardRun!, queue: api().cardRun!.queue.slice(0, 2) }));
    rate('1');
    rate('2');
    rate('2'); // the retry
    await screen.findByTestId('card-summary');
    const before = (await cardsOfStore(store)).states;
    act(() => api().undoRating({ reviewId: (api().cards.reviews.at(-1))!.id, key: api().cards.reviews.at(-1)!.cardKey, prev: null, keptSchedule: true }));
    await waitFor(async () => expect((await cardsOfStore(store)).reviews).toHaveLength(2));
    expect((await cardsOfStore(store)).states).toEqual(before);
  });

  it('practice: the box 1 count leaves out new cards rated Got it, and keeps new ones missed', async () => {
    const { api } = await start('Cram');
    act(() => api().setCardRun({ ...api().cardRun!, queue: api().cardRun!.queue.slice(0, 2) }));
    rate('2');
    rate('1');
    rate('2');
    const summary = await screen.findByTestId('card-summary');
    expect(within(summary).getByTestId('summary-box1')).toHaveTextContent('1');
    expect(within(summary).getByRole('button', { name: 'Review 1 again' })).toBeInTheDocument();
  });

  it('Cram never changes the schedule', async () => {
    const { store } = await start('Cram');
    fireEvent.keyDown(window, { key: ' ' });
    expect(screen.getAllByText('practice only')).toHaveLength(2);
    fireEvent.keyDown(window, { key: '2' });
    await waitFor(async () => expect((await cardsOfStore(store)).reviews).toEqual([expect.objectContaining({ cram: true })]));
    expect((await cardsOfStore(store)).states).toEqual({});
  });

  it('flagging a card saves a card flag', async () => {
    const { store } = await start();
    fireEvent.click(screen.getByRole('button', { name: 'Flag this card' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('heading')).toHaveTextContent('Flag this card');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save flag' }));
    await waitFor(async () => {
      const f = (await store.read('flags')) as FlagsDoc;
      expect(f.flags.filter((x) => x.source === 'user')).toEqual([expect.objectContaining({ itemType: 'card', questionId: expect.stringMatching(/^c-/), mode: 'review' })]);
    });
  });

  it('the summary counts reviewed, first-try Got it and box 1, and offers to drill those topics', async () => {
    const { api } = await start();
    act(() => api().setCardRun({ ...api().cardRun!, queue: api().cardRun!.queue.slice(0, 2) }));
    fireEvent.keyDown(window, { key: ' ' });
    fireEvent.keyDown(window, { key: '2' }); // Got it
    await waitFor(() => expect(screen.getByTestId('card-position')).toHaveTextContent('Card 2 of 2'));
    fireEvent.keyDown(window, { key: ' ' });
    fireEvent.keyDown(window, { key: '1' }); // Again → comes back as card 3
    await waitFor(() => expect(screen.getByTestId('card-position')).toHaveTextContent('Card 3 of 3'));
    fireEvent.keyDown(window, { key: ' ' });
    fireEvent.keyDown(window, { key: '2' });
    const summary = await screen.findByTestId('card-summary');
    expect(within(summary).getByTestId('summary-reviewed')).toHaveTextContent('2');
    expect(within(summary).getByTestId('summary-first-try')).toHaveTextContent('50%');
    expect(within(summary).getByTestId('summary-next')).toHaveTextContent('Next due: 2 cards tomorrow');
    expect(within(summary).getByRole('link', { name: /^Drill/ }).getAttribute('href')).toMatch(/^#\/drill\?topics=/);
  });
});
