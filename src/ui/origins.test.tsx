import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { makePack } from '../../test/makePack';
import { buildDrill } from '../engine/select';
import { indexPack } from '../engine/packIndex';
import { mulberry32 } from '../engine/rng';
import type { Pack } from '../pack/schema';
import { AppProvider } from '../state/AppProvider';
import { MemoryDataStore } from '../storage/DataStore';
import { App } from './App';

/** Four questions: one "generated", one from a plain origin, one from each of two featured origins. */
function customPack(): Pack {
  const pack = makePack({ alpha: 4 }, { questionCount: 2 });
  pack.levels = [{ id: 'sprout', label: 'Sprout' }];
  pack.origins = [
    { id: 'diary', label: 'Expedition diary' },
    { id: 'notebook', label: 'Field notebook', featured: true },
    { id: 'archive', label: "Keeper's archive", shortLabel: 'archive', featured: true },
  ];
  pack.questions.forEach((q, i) => Object.assign(q, { level: 'sprout', origin: ['generated', 'diary', 'notebook', 'archive'][i] }));
  return pack;
}

async function open(hash: string, pack: Pack) {
  window.location.hash = hash;
  render(
    <AppProvider store={new MemoryDataStore()} bundledPacks={[pack]} loadImported={async () => []} saveImported={async () => {}}>
      <App />
    </AppProvider>,
  );
}

beforeEach(() => {
  window.location.hash = '#/';
});
afterEach(cleanup);

describe('featured origins declared by a pack', () => {
  it('each gets a Practice tile under its own label, with a link to its drill', async () => {
    await open('#/drill', customPack());
    const tiles = await screen.findAllByTestId('bank-tile');
    expect(tiles.map((t) => within(t).getByRole('heading').textContent)).toEqual(['Field notebook', "Keeper's archive"]);
    expect(tiles.map((t) => within(t).getByTestId('drill-bank').textContent)).toEqual(['Drill Field notebook', 'Drill archive']);
    // "bank" names the first one (older links); the others use their id.
    expect(tiles.map((t) => within(t).getByTestId('drill-bank').getAttribute('href'))).toEqual(['#/drill?source=bank&filter=unseen', '#/drill?source=archive&filter=unseen']);
  });

  it('each is a drill source', async () => {
    await open('#/drill?source=archive', customPack());
    expect(await screen.findByRole('radio', { name: 'Archive only' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Field notebook only' })).not.toBeChecked();
    expect(screen.queryByRole('radio', { name: /diary/i })).toBeNull();
    expect(screen.getByRole('button', { name: 'Start drill · 1 archive question' })).toBeInTheDocument();
  });
});

describe('badges', () => {
  it.each([
    ['notebook', 'Field notebook', 'Field notebook'],
    ['archive', "Keeper's archive", 'archive'],
  ])('a question from %s shows the pack labels', async (id, label, short) => {
    const user = userEvent.setup();
    await open(`#/drill?source=${id}`, customPack());
    await user.click(await screen.findByRole('button', { name: `Start drill · 1 ${short} question` }));
    expect(await screen.findByTestId('bank-badge')).toHaveTextContent(label);
    expect(screen.getByText('Sprout')).toBeInTheDocument();
  });

  it('"generated" has none, and a plain origin is not a drill source', () => {
    const ix = indexPack(customPack());
    const opts = { topicIds: new Set(['alpha-t']), filter: 'all' as const, count: 'all' as const };
    expect(buildDrill(ix, [], { ...opts, source: 'diary' }, mulberry32(1))).toHaveLength(1);
    expect(buildDrill(ix, [], { ...opts, source: 'bank' }, mulberry32(1)).map((q) => q.origin)).toEqual(['notebook']);
  });
});
