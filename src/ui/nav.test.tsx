import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { makePack } from '../../test/makePack';
import type { Pack } from '../pack/schema';
import { AppProvider } from '../state/AppProvider';
import { MemoryDataStore } from '../storage/DataStore';
import { App } from './App';
import { packBadge } from './packSummary';

const noImports = async () => [] as Pack[];
const noSave = async () => {};

async function open(packs: Pack[], store = new MemoryDataStore(), hash = '#/') {
  window.location.hash = hash;
  render(
    <AppProvider store={store} meta={store} bundledPacks={packs} loadImported={noImports} saveImported={noSave}>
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

const links = (el: HTMLElement) => within(el).getAllByRole('link').map((a) => a.textContent!.replace(/\d+$/, ''));

describe('navigation', () => {
  it('the sidebar (default) has Home, Cards, Practice and Settings; Practice covers drill and mock', async () => {
    await open([makePack({ a: 2 })], new MemoryDataStore(), '#/mock');
    const side = screen.getByTestId('sidebar');
    expect(links(within(side).getByRole('navigation'))).toEqual(['Home', 'Cards', 'Practice', 'Settings']);
    expect(within(side).getByRole('link', { name: 'Practice' }).getAttribute('aria-current')).toBe('page');
    expect(screen.queryByRole('banner')).toBeNull();
  });

  it('"Top bar" replaces the sidebar with a header', async () => {
    const store = new MemoryDataStore();
    store.meta = { appearance: { laptopNav: 'top' } };
    await open([makePack({ a: 2 })], store);
    expect(screen.queryByTestId('sidebar')).toBeNull();
    expect(links(within(screen.getByRole('banner')).getByRole('navigation'))).toEqual(['Home', 'Cards', 'Practice']);
    expect(within(screen.getByRole('banner')).getByRole('link', { name: 'Settings' })).toBeTruthy();
  });

  it('Welcome has no sidebar or top bar until a pack is imported', async () => {
    for (const laptopNav of ['sidebar', 'top']) {
      const store = new MemoryDataStore();
      store.meta = { appearance: { laptopNav } };
      await open([], store);
      expect(screen.getByTestId('welcome')).toBeTruthy();
      expect(screen.queryByTestId('sidebar')).toBeNull();
      expect(screen.queryByRole('banner')).toBeNull();
      expect(screen.queryByRole('navigation')).toBeNull();
      cleanup();
    }
    // The restore page keeps it: it is the way back.
    await open([], new MemoryDataStore(), '#/data');
    expect(screen.getByTestId('sidebar')).toBeTruthy();
  });

  it('the pack switcher lists every pack with its counts and switches to the chosen one', async () => {
    const a = makePack({ a: 3 });
    const b = { ...makePack({ b: 2 }), packId: 'perf-pack', title: 'Second pack' };
    const store = await open([a, b]);
    fireEvent.click(screen.getByRole('button', { name: new RegExp(a.title) }));
    const sheet = screen.getByRole('dialog', { name: 'Your packs' });
    expect(within(sheet).getByText('3 questions · 0 cards · 0 due')).toBeTruthy();
    fireEvent.click(within(sheet).getByRole('button', { name: /Second pack/ }));
    expect(screen.queryByRole('dialog')).toBeNull();
    await waitFor(async () => expect(((await store.read('progress')) as { settings: { activePackId: string } }).settings.activePackId).toBe('perf-pack'));
  });

  it('full-screen flows show no navigation', async () => {
    await open([makePack({ a: 2 })], new MemoryDataStore(), '#/drill');
    fireEvent.click(await screen.findByRole('button', { name: /Start drill/ }));
    await screen.findByTestId('drill-position');
    expect(screen.queryByTestId('sidebar')).toBeNull();
    expect(screen.queryByRole('link', { name: 'Practice' })).toBeNull();
  });

  it('a pack badge is two letters', () => {
    expect(packBadge('Second pack')).toBe('SP');
    expect(packBadge('Botany')).toBe('Bo');
    expect(packBadge('')).toBe('?');
  });
});
